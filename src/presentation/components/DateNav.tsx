import { addLocalDays, isLocalDate } from '../../domain/values/local-date';
import { Icon } from './Icon';
import styles from './DateNav.module.css';

export function DateNav({
  date,
  today,
  onChange,
}: {
  date: string;
  today: string;
  onChange: (date: string) => void;
}) {
  return (
    <nav className={styles.nav} aria-label="Date">
      <button
        type="button"
        className={styles.step}
        onClick={() => onChange(addLocalDays(date, -1))}
        aria-label="Previous day"
        title="Previous day"
      >
        <Icon name="chevron-left" size={20} />
      </button>
      <label className={styles.field}>
        <span className={styles.srOnly}>Date</span>
        <input
          className={styles.input}
          type="date"
          value={date}
          max={today}
          onChange={(event) => {
            if (isLocalDate(event.target.value)) onChange(event.target.value);
          }}
        />
      </label>
      <button
        type="button"
        className={styles.today}
        onClick={() => onChange(today)}
        aria-label="Today"
        title="Today"
      >
        <Icon name="calendar-dot" size={20} />
      </button>
      <button
        type="button"
        className={styles.step}
        onClick={() => onChange(addLocalDays(date, 1))}
        aria-label="Next day"
        title="Next day"
        disabled={date >= today}
      >
        <Icon name="chevron-right" size={20} />
      </button>
    </nav>
  );
}
