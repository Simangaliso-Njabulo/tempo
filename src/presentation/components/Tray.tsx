import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import type { Block } from '../../domain/entities/block';
import type { Routine, RoutineException } from '../../domain/entities/routine';
import type { Task } from '../../domain/entities/task';
import { isRoutineDue, isRoutinePlaced } from '../../domain/services/routine-occurrence';
import type { LocalDate } from '../../domain/values/local-date';
import { formatDuration, formatTime, type TimeFormat } from '../utils/format-time';
import { Icon } from './Icon';
import styles from './Tray.module.css';

export function Tray({
  date,
  tasks,
  blocks,
  routines,
  exceptions,
  timeFormat,
  installPrompt,
  onAddTask,
  onOpenTask,
  onPlaceTask,
  onPlaceRoutine,
  onSkipRoutine,
  onOpenRoutine,
  onStartDrag,
  onOpenPlan,
}: {
  date: LocalDate;
  tasks: Task[];
  blocks: Block[];
  routines: Routine[];
  exceptions: RoutineException[];
  timeFormat: TimeFormat;
  installPrompt?: ReactNode;
  onAddTask: (title: string) => Promise<void>;
  onOpenTask: (task: Task) => void;
  onPlaceTask: (task: Task) => void;
  onPlaceRoutine: (routine: Routine) => void;
  onSkipRoutine: (routine: Routine) => void;
  onOpenRoutine: (routine: Routine) => void;
  onStartDrag: (event: ReactPointerEvent, task: Task) => void;
  onOpenPlan: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const rootRef = useRef<HTMLElement | null>(null);

  /*
   * The toast is fixed to the viewport, so it needs to know how tall the tray
   * is to stay above it. The tray grows and shrinks (collapse, task list,
   * install hint), so this is measured rather than guessed.
   */
  useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const publish = () => {
      document.documentElement.style.setProperty(
        '--tempo-tray-height',
        `${Math.round(node.getBoundingClientRect().height)}px`,
      );
    };
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(node);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--tempo-tray-height');
    };
  }, []);

  const inbox = tasks.filter((task) => task.status === 'inbox');
  const due = useMemo(
    () =>
      routines.filter(
        (routine) => isRoutineDue(routine, date, exceptions) && !isRoutinePlaced(blocks, routine.id, date),
      ),
    [routines, date, exceptions, blocks],
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await onAddTask(title);
      setTitle('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'That task could not be added.');
    } finally {
      setSubmitting(false);
    }
  };

  const startDrag = (event: ReactPointerEvent, task: Task) => {
    if (event.nativeEvent.isTrusted) event.currentTarget.setPointerCapture(event.pointerId);
    onStartDrag(event, task);
  };

  return (
    <section
      id="tray-panel"
      className={`${styles.tray} ${expanded ? styles.expanded : styles.collapsed} ${installPrompt ? styles.withHint : ''}`}
      aria-label="Task tray"
      ref={rootRef}
    >
      <div className={styles.topRow}>
        <button
          type="button"
          className={styles.handle}
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          aria-controls="tray-panel"
          aria-label={expanded ? 'Collapse' : 'Plan'}
          title={expanded ? 'Collapse' : 'Plan'}
        >
          <Icon name="chevron-up" size={20} className={expanded ? styles.flipped : undefined} />
        </button>
        <span className={styles.count}>{inbox.length} to place</span>
        <button
          type="button"
          className={styles.planButton}
          onClick={onOpenPlan}
          aria-label="Add block"
          title="Add block"
        >
          <Icon name="plus" size={20} />
        </button>
      </div>

      <form className={styles.brainDump} onSubmit={(event) => void submit(event)}>
        <label className={styles.srOnly} htmlFor="brain-dump">
          Brain dump
        </label>
        <input
          id="brain-dump"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What needs doing?"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={200}
        />
        <button type="submit" disabled={!title.trim() || submitting} aria-label="Add" title="Add">
          <Icon name="arrow-right" size={20} />
        </button>
      </form>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      {inbox.length === 0 ? (
        <p className={styles.empty}>Inbox is clear. A blank day is allowed.</p>
      ) : (
        <div className={styles.list} role="list" aria-label="Tasks to place">
          {inbox.map((task) => (
            <div key={task.id} className={styles.item} role="listitem">
              <button
                type="button"
                className={styles.chip}
                onClick={() => onOpenTask(task)}
              >
                <span className={styles.chipTitle}>{task.title}</span>
                {task.carriedFrom ? (
                  <span className={styles.badge}>
                    <Icon name="carried" size={12} />
                    Carried over
                  </span>
                ) : null}
              </button>
              <span
                className={styles.dragGrip}
                aria-hidden="true"
                data-drag-grip
                onPointerDown={(event) => startDrag(event, task)}
              />
              <button
                type="button"
                className={styles.place}
                onClick={() => onPlaceTask(task)}
                aria-label={`Place ${task.title}`}
                title={`Place ${task.title}`}
              >
                <Icon name="calendar-plus" size={18} />
              </button>
            </div>
          ))}
        </div>
      )}

      {expanded ? (
        <div className={styles.routines} aria-label="Routines">
          <h2>Routines</h2>
          {due.length === 0 ? <p className={styles.empty}>No routines due today.</p> : null}
          {due.map((routine) => (
            <div key={routine.id} className={styles.item}>
              <button type="button" className={styles.chip} onClick={() => onOpenRoutine(routine)}>
                <span className={styles.chipTitle}>{routine.title}</span>
                <span className={styles.meta}>
                  {formatTime(routine.preferredStartMin, timeFormat)} · {formatDuration(routine.durationMin)}
                </span>
              </button>
              <button
                type="button"
                className={styles.place}
                onClick={() => onPlaceRoutine(routine)}
                aria-label="Place"
                title="Place"
              >
                <Icon name="calendar-plus" size={18} />
              </button>
              <button
                type="button"
                className={styles.skip}
                onClick={() => onSkipRoutine(routine)}
                aria-label={`Skip ${routine.title}`}
                title={`Skip ${routine.title}`}
              >
                <Icon name="skip-forward" size={18} />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {installPrompt}
    </section>
  );
}
