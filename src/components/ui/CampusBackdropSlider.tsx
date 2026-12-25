import { useEffect, useMemo, useState } from 'react';
import schoolTeacherImg from '@/assets/images/school_teacher_classroom_1798218967845.jpg';
import schoolLibraryImg from '@/assets/images/school_students_library_1798218967815.jpg';
import schoolScienceImg from '@/assets/images/school_science_lab_1798218968473.jpg';
import schoolCourtyardImg from '@/assets/images/school_campus_courtyard_1798218967963.jpg';
import schoolParentImg from '@/assets/images/school_parent_meeting_1798218968297.jpg';
import adminMeetingImg from '@/assets/images/admin_staff_meeting_1798219518620.jpg';
import adminDeskImg from '@/assets/images/admin_office_desk_1798219517953.jpg';
import adminPlanningImg from '@/assets/images/admin_principal_planning_1798219517907.jpg';
import parentMobilePayImg from '@/assets/images/parent_mobile_payment_1798219518371.jpg';
import parentLaptopPayImg from '@/assets/images/parent_laptop_payment_1798219519217.jpg';
import parentCouplePayImg from '@/assets/images/parent_couple_online_fees_1798219519243.jpg';
import { cn } from '@/lib/cn';

export type BackdropPortal =
  | 'landing'
  | 'teacher'
  | 'admin'
  | 'parent'
  | 'sponsor'
  | 'platform'
  | 'activate';

interface SlideItem {
  id: string;
  src: string;
  alt: string;
  positionClass?: string;
}

const SLIDE_BANK: Record<string, SlideItem> = {
  courtyard: {
    id: 'courtyard',
    src: schoolCourtyardImg,
    alt: 'Students walking across the sunlit bilingual college courtyard',
    positionClass: 'object-center',
  },
  teacher: {
    id: 'teacher',
    src: schoolTeacherImg,
    alt: 'Teacher guiding secondary school students in class',
    positionClass: 'object-[center_25%]',
  },
  library: {
    id: 'library',
    src: schoolLibraryImg,
    alt: 'Secondary school students studying together in the library',
    positionClass: 'object-center',
  },
  science: {
    id: 'science',
    src: schoolScienceImg,
    alt: 'Teacher and students conducting a science lab experiment',
    positionClass: 'object-[center_25%]',
  },
  parent: {
    id: 'parent',
    src: schoolParentImg,
    alt: 'Parents discussing student progress with the principal',
    positionClass: 'object-[center_25%]',
  },
  adminMeeting: {
    id: 'adminMeeting',
    src: adminMeetingImg,
    alt: 'School administration staff meeting around a conference table',
    positionClass: 'object-[center_25%]',
  },
  adminDesk: {
    id: 'adminDesk',
    src: adminDeskImg,
    alt: 'School administrative staff reviewing student enrollment files',
    positionClass: 'object-[center_25%]',
  },
  adminPlanning: {
    id: 'adminPlanning',
    src: adminPlanningImg,
    alt: 'Principal and school bursar reviewing operational plans',
    positionClass: 'object-[center_20%]',
  },
  parentMobile: {
    id: 'parentMobile',
    src: parentMobilePayImg,
    alt: 'Parent making a school fee payment with a smartphone',
    positionClass: 'object-[center_25%]',
  },
  parentLaptop: {
    id: 'parentLaptop',
    src: parentLaptopPayImg,
    alt: 'Parent completing an online tuition payment on a laptop and phone',
    positionClass: 'object-[center_25%]',
  },
  parentCouple: {
    id: 'parentCouple',
    src: parentCouplePayImg,
    alt: 'Parents confirming online school fee payment on laptop and phone',
    positionClass: 'object-[center_25%]',
  },
};

const PORTAL_ORDER: Record<BackdropPortal, Array<keyof typeof SLIDE_BANK>> = {
  landing: ['courtyard', 'teacher', 'library', 'science', 'parent'],
  teacher: ['teacher', 'science', 'library', 'courtyard'],
  admin: ['adminMeeting', 'adminDesk', 'adminPlanning'],
  parent: ['parentMobile', 'parentLaptop', 'parentCouple'],
  sponsor: ['library', 'courtyard', 'science', 'parent'],
  platform: ['adminPlanning', 'adminMeeting', 'courtyard', 'library'],
  activate: ['library', 'teacher', 'courtyard', 'science'],
};

export function CampusBackdropSlider({
  portal = 'landing',
  variant = 'split',
  intervalMs = 6500,
  className,
}: {
  portal?: BackdropPortal;
  variant?: 'hero' | 'split';
  intervalMs?: number;
  className?: string;
}) {
  const slides = useMemo(
    () => (PORTAL_ORDER[portal] ?? PORTAL_ORDER.landing).map((k) => SLIDE_BANK[k]),
    [portal]
  );

  const [index, setIndex] = useState(0);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setIndex(0);
  }, [portal]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    if (reducedMotion || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [reducedMotion, slides.length, intervalMs]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        'hidden md:block pointer-events-none select-none absolute inset-0 overflow-hidden',
        className
      )}
    >
      {/* Smooth auto-swiping school photographs (compositor-only opacity + gentle translate) */}
      {slides.map((slide, i) => {
        if (failedIds[slide.id]) return null;
        const isActive = i === index;
        const isPrev = i === (index - 1 + slides.length) % slides.length;
        return (
          <img
            key={slide.id}
            src={slide.src}
            alt=""
            referrerPolicy="no-referrer"
            loading={i === 0 ? 'eager' : 'lazy'}
            decoding="async"
            onError={() =>
              setFailedIds((prev) => (prev[slide.id] ? prev : { ...prev, [slide.id]: true }))
            }
            className={cn(
              'absolute inset-0 w-full h-full object-cover will-change-[opacity,transform]',
              slide.positionClass ?? 'object-center',
              reducedMotion
                ? 'transition-none'
                : 'transition-[opacity,transform] duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
              isActive
                ? 'opacity-100 scale-100 translate-x-0 z-[2]'
                : isPrev && !reducedMotion
                ? 'opacity-0 scale-[1.03] -translate-x-4 z-[1]'
                : 'opacity-0 scale-[1.03] translate-x-4 z-0'
            )}
          />
        );
      })}

      {/* Theme color overlay at reduced opacity so photography breathes behind crisp white text */}
      <div
        className="absolute inset-0 z-[3]"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--hero-bg) 70%, transparent)',
        }}
      />

      {/* Directional contrast scrim matching WCAG AA+ legibility on both light & dark themes */}
      <div
        className={cn(
          'absolute inset-0 z-[4]',
          variant === 'hero'
            ? 'bg-gradient-to-r from-black/55 via-black/30 to-black/15'
            : 'bg-gradient-to-b from-black/45 via-black/15 to-black/60'
        )}
      />
    </div>
  );
}
