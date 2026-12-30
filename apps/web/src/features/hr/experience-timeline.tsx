import type { Experience } from '@arza/contracts';
import type { JSX } from 'react';

// Línea de tiempo de la experiencia (28/12/2026): una barra por empleo. Es un apoyo visual; los
// mismos datos están en las filas, por eso el lector de pantalla no la lee.

type Job = Pick<Experience, 'id' | 'company' | 'starts_on' | 'ends_on'>;

const day = (date: string): number => Date.parse(`${date}T00:00:00Z`);

export function ExperienceTimeline(props: {
  readonly jobs: readonly Job[];
  /** Hoy en Bogotá: hasta ahí llega el empleo actual. */
  readonly today: string;
}): JSX.Element | null {
  const { jobs, today } = props;
  if (jobs.length === 0) return null;
  const from = Math.min(...jobs.map((job) => day(job.starts_on)));
  const to = Math.max(...jobs.map((job) => day(job.ends_on ?? today)));
  const share = (span: number): string => `${String((span / Math.max(to - from, 1)) * 100)}%`;
  return (
    <div aria-hidden="true" className="flex flex-col gap-2 text-[0.8125rem]">
      {jobs.map((job) => {
        const start = day(job.starts_on);
        return (
          <div key={job.id} className="grid gap-1 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
            <span className="truncate text-muted-foreground">{job.company}</span>
            <span className="relative h-5 overflow-hidden rounded-[3px] bg-muted">
              <span
                className="absolute inset-y-0 min-w-1 rounded-[3px] bg-(--module)"
                style={{
                  left: share(start - from),
                  width: share(day(job.ends_on ?? today) - start),
                }}
              />
            </span>
          </div>
        );
      })}
      <div className="flex justify-between text-muted-foreground tabular-nums sm:pl-44">
        <span>{new Date(from).getUTCFullYear()}</span>
        <span>{new Date(to).getUTCFullYear()}</span>
      </div>
    </div>
  );
}
