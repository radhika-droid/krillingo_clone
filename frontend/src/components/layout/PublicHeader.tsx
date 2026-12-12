'use client';

import React from 'react';
import Link from 'next/link';
import { Globe } from 'lucide-react';
import { useCurrentUser } from '@/hooks/useLearningData';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { KrillingoLogo } from '../ui/KrillingoLogo';

export const PublicHeader: React.FC = () => {
  const { data: user } = useCurrentUser();

  return (
    <header className="sticky top-0 z-30 border-b-2 border-[#E5E7EB] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <KrillingoLogo to="/" />
          <Badge tone="slate" className="hidden md:inline-flex">
            <Globe className="h-3.5 w-3.5 text-[#1CB0F6]" />
            Site Language: English
          </Badge>
        </div>

        <nav aria-label="Primary" className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/courses"
            className="hidden sm:inline-flex rounded-xl px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            Courses
          </Link>
          {user && !user.isGuest ? (
            <Link href="/learn">
              <Button size="sm">Continue Learning</Button>
            </Link>
          ) : (
            <>
              <Link href="/login">
                <Button variant="outline" size="sm">
                  Log In
                </Button>
              </Link>
              <Link href="/onboarding">
                <Button size="sm">Get Started</Button>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
};
