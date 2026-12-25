-- =============================================================================
-- Phase 6: Parent Portal, Futura Pay / Mobile Money Payments, Receipts & Reminders
-- =============================================================================

-- 1. Add 'futura_pay' payment method idempotently
ALTER TYPE public.payment_method ADD VALUE IF NOT EXISTS 'futura_pay';

-- 2. Optional proof path column on append-only payments ledger
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS proof_path text;

-- 3. Parent notification & language preferences
CREATE TABLE IF NOT EXISTS public.parent_preferences (
  parent_id uuid PRIMARY KEY REFERENCES public.parents(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  language text NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'fr')),
  whatsapp_opt_out boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.parent_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS parent_preferences_parent_own ON public.parent_preferences;
CREATE POLICY parent_preferences_parent_own
  ON public.parent_preferences
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.parents p
      WHERE p.id = parent_preferences.parent_id
        AND p.profile_id = auth.uid()
        AND p.school_id = public.current_school_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.parents p
      WHERE p.id = parent_preferences.parent_id
        AND p.profile_id = auth.uid()
        AND p.school_id = public.current_school_id()
    )
  );

DROP POLICY IF EXISTS parent_preferences_admin_read ON public.parent_preferences;
CREATE POLICY parent_preferences_admin_read
  ON public.parent_preferences
  FOR SELECT
  USING (
    parent_preferences.school_id = public.current_school_id()
    AND (public.has_permission('fees', 'view') OR public.has_permission('students', 'view'))
  );

-- 4. Reminder dispatch log for rate limiting and audit
CREATE TABLE IF NOT EXISTS public.reminder_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.parents(id) ON DELETE SET NULL,
  phone_e164 text NOT NULL,
  template_key text NOT NULL CHECK (
    template_key IN (
      'installment_due_soon',
      'overdue',
      'payment_received',
      'absence_alert',
      'results_published'
    )
  ),
  language text NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'fr')),
  reference_key text,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'skipped_opt_out', 'skipped_rate_limit', 'failed')),
  sent_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reminder_logs_rate_limit
  ON public.reminder_logs(phone_e164, template_key, sent_at DESC);

ALTER TABLE public.reminder_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS reminder_logs_admin_read ON public.reminder_logs;
CREATE POLICY reminder_logs_admin_read
  ON public.reminder_logs
  FOR SELECT
  USING (
    reminder_logs.school_id = public.current_school_id()
    AND public.has_permission('fees', 'view')
  );

-- 5. RPC: Record manual cash/bank payment (append-only, Accountant / Principal / Secretary)
CREATE OR REPLACE FUNCTION public.record_manual_payment(
  p_student_id uuid,
  p_amount integer,
  p_method public.payment_method,
  p_reference text DEFAULT NULL,
  p_proof_path text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_school_id uuid := public.current_school_id();
  v_actor_id uuid := auth.uid();
  v_parent_id uuid;
  v_parent_profile_id uuid;
  v_receipt_no text;
  v_payment public.payments%ROWTYPE;
  v_balance integer;
BEGIN
  IF v_actor_id IS NULL OR v_school_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.has_permission('fees', 'create') AND NOT public.has_permission('fees', 'edit') THEN
    RAISE EXCEPTION 'Only authorised finance staff can record manual payments';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.students WHERE id = p_student_id AND school_id = v_school_id
  ) THEN
    RAISE EXCEPTION 'Student not found in current school';
  END IF;

  SELECT sp.parent_id, pa.profile_id
  INTO v_parent_id, v_parent_profile_id
  FROM public.student_parents sp
  JOIN public.parents pa ON pa.id = sp.parent_id
  WHERE sp.student_id = p_student_id AND sp.school_id = v_school_id
  ORDER BY sp.is_primary DESC
  LIMIT 1;

  v_receipt_no := public.next_display_id(v_school_id, 'receipt', to_char(now(), 'YY'));

  INSERT INTO public.payments (
    school_id, student_id, payer_parent_id, amount, method,
    provider_ref, proof_path, status, recorded_by, receipt_no, paid_at
  ) VALUES (
    v_school_id,
    p_student_id,
    v_parent_id,
    p_amount,
    p_method,
    nullif(trim(coalesce(p_reference, '')), ''),
    nullif(trim(coalesce(p_proof_path, '')), ''),
    'succeeded',
    v_actor_id,
    v_receipt_no,
    now()
  )
  RETURNING * INTO v_payment;

  SELECT coalesce(balance, 0) INTO v_balance
  FROM public.student_fee_balances
  WHERE student_id = p_student_id;

  IF v_parent_profile_id IS NOT NULL THEN
    INSERT INTO public.notifications (school_id, profile_id, kind, payload)
    VALUES (
      v_school_id,
      v_parent_profile_id,
      'payment_received',
      jsonb_build_object(
        'payment_id', v_payment.id,
        'receipt_no', v_receipt_no,
        'amount', p_amount,
        'method', p_method,
        'student_id', p_student_id,
        'balance_after', coalesce(v_balance, 0)
      )
    );
  END IF;

  INSERT INTO public.audit_log (school_id, actor_id, action, table_name, row_id, after)
  VALUES (
    v_school_id,
    v_actor_id,
    'payment.manual_record',
    'payments',
    v_payment.id::text,
    jsonb_build_object(
      'student_id', p_student_id,
      'amount', p_amount,
      'method', p_method,
      'receipt_no', v_receipt_no,
      'provider_ref', v_payment.provider_ref,
      'proof_path', v_payment.proof_path
    )
  );

  RETURN jsonb_build_object(
    'payment_id', v_payment.id,
    'receipt_no', v_receipt_no,
    'status', v_payment.status,
    'balance_after', coalesce(v_balance, 0)
  );
END;
$$;

-- 6. RPC: Reconcile a pending payment (Accountant / Principal only)
CREATE OR REPLACE FUNCTION public.reconcile_pending_payment(
  p_payment_id uuid,
  p_status public.payment_status,
  p_reference text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_school_id uuid := public.current_school_id();
  v_actor_id uuid := auth.uid();
  v_payment public.payments%ROWTYPE;
  v_receipt_no text;
  v_parent_profile_id uuid;
  v_balance integer;
BEGIN
  IF v_actor_id IS NULL OR v_school_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.has_permission('fees', 'approve') AND NOT public.has_permission('fees', 'edit') THEN
    RAISE EXCEPTION 'Only Accountant or Principal can reconcile pending payments';
  END IF;

  IF p_status NOT IN ('succeeded', 'failed') THEN
    RAISE EXCEPTION 'Reconciliation target status must be succeeded or failed';
  END IF;

  SELECT * INTO v_payment
  FROM public.payments
  WHERE id = p_payment_id AND school_id = v_school_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found';
  END IF;

  IF v_payment.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending payments can be reconciled (current: %)', v_payment.status;
  END IF;

  v_receipt_no := v_payment.receipt_no;
  IF p_status = 'succeeded' AND v_receipt_no IS NULL THEN
    v_receipt_no := public.next_display_id(v_school_id, 'receipt', to_char(now(), 'YY'));
  END IF;

  UPDATE public.payments
  SET
    status = p_status,
    receipt_no = v_receipt_no,
    provider_ref = coalesce(nullif(trim(coalesce(p_reference, '')), ''), provider_ref),
    recorded_by = v_actor_id,
    paid_at = CASE WHEN p_status = 'succeeded' THEN now() ELSE paid_at END,
    updated_at = now()
  WHERE id = p_payment_id
  RETURNING * INTO v_payment;

  IF p_status = 'succeeded' AND v_payment.payer_parent_id IS NOT NULL THEN
    SELECT profile_id INTO v_parent_profile_id
    FROM public.parents WHERE id = v_payment.payer_parent_id;

    SELECT coalesce(balance, 0) INTO v_balance
    FROM public.student_fee_balances WHERE student_id = v_payment.student_id;

    IF v_parent_profile_id IS NOT NULL THEN
      INSERT INTO public.notifications (school_id, profile_id, kind, payload)
      VALUES (
        v_school_id,
        v_parent_profile_id,
        'payment_received',
        jsonb_build_object(
          'payment_id', v_payment.id,
          'receipt_no', v_receipt_no,
          'amount', v_payment.amount,
          'method', v_payment.method,
          'student_id', v_payment.student_id,
          'balance_after', coalesce(v_balance, 0)
        )
      );
    END IF;
  END IF;

  INSERT INTO public.audit_log (school_id, actor_id, action, table_name, row_id, before, after)
  VALUES (
    v_school_id,
    v_actor_id,
    'payment.reconcile',
    'payments',
    v_payment.id::text,
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', p_status, 'receipt_no', v_receipt_no, 'provider_ref', v_payment.provider_ref)
  );

  RETURN jsonb_build_object(
    'payment_id', v_payment.id,
    'status', v_payment.status,
    'receipt_no', v_receipt_no
  );
END;
$$;

-- 7. RPC: Apply verified provider webhook event (service_role only, idempotent)
CREATE OR REPLACE FUNCTION public.apply_webhook_payment_event(
  p_provider text,
  p_event_id text,
  p_reference text,
  p_status public.payment_status,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.payments%ROWTYPE;
  v_receipt_no text;
  v_parent_profile_id uuid;
  v_balance integer;
  v_inserted integer;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Only server webhook service role can apply webhook events';
  END IF;

  INSERT INTO public.payment_webhook_events (event_id, provider, payload)
  VALUES (p_event_id, p_provider, coalesce(p_payload, '{}'::jsonb))
  ON CONFLICT (event_id) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN
    RETURN jsonb_build_object('ok', true, 'duplicate', true, 'event_id', p_event_id);
  END IF;

  SELECT * INTO v_payment
  FROM public.payments
  WHERE provider_ref = p_reference
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', true, 'matched', false, 'reference', p_reference);
  END IF;

  IF v_payment.status = 'succeeded' THEN
    RETURN jsonb_build_object('ok', true, 'already_succeeded', true, 'receipt_no', v_payment.receipt_no);
  END IF;

  v_receipt_no := v_payment.receipt_no;
  IF p_status = 'succeeded' AND v_receipt_no IS NULL THEN
    v_receipt_no := public.next_display_id(v_payment.school_id, 'receipt', to_char(now(), 'YY'));
  END IF;

  UPDATE public.payments
  SET
    status = p_status,
    receipt_no = v_receipt_no,
    paid_at = CASE WHEN p_status = 'succeeded' THEN now() ELSE paid_at END,
    updated_at = now()
  WHERE id = v_payment.id
  RETURNING * INTO v_payment;

  IF p_status = 'succeeded' AND v_payment.payer_parent_id IS NOT NULL THEN
    SELECT profile_id INTO v_parent_profile_id
    FROM public.parents WHERE id = v_payment.payer_parent_id;

    SELECT coalesce(balance, 0) INTO v_balance
    FROM public.student_fee_balances WHERE student_id = v_payment.student_id;

    IF v_parent_profile_id IS NOT NULL THEN
      INSERT INTO public.notifications (school_id, profile_id, kind, payload)
      VALUES (
        v_payment.school_id,
        v_parent_profile_id,
        'payment_received',
        jsonb_build_object(
          'payment_id', v_payment.id,
          'receipt_no', v_receipt_no,
          'amount', v_payment.amount,
          'method', v_payment.method,
          'student_id', v_payment.student_id,
          'balance_after', coalesce(v_balance, 0)
        )
      );
    END IF;
  END IF;

  INSERT INTO public.audit_log (school_id, actor_id, action, table_name, row_id, before, after)
  VALUES (
    v_payment.school_id,
    NULL,
    'payment.webhook_update',
    'payments',
    v_payment.id::text,
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('provider', p_provider, 'event_id', p_event_id, 'status', p_status, 'receipt_no', v_receipt_no)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'matched', true,
    'payment_id', v_payment.id,
    'status', v_payment.status,
    'receipt_no', v_receipt_no
  );
END;
$$;
