import { DateNav } from './DateNav';
import { Icon } from './Icon';
import styles from './Header.module.css';

export function Header({
  date,
  today,
  canCloseDay,
  onDate,
  onSettings,
  onCloseDay,
}: {
  date: string;
  today: string;
  canCloseDay: boolean;
  onDate: (date: string) => void;
  onSettings: () => void;
  onCloseDay: () => void;
}) {
  return (
    <>
      <div className={styles.bar}>
        <strong className={styles.brand}>TEMPO</strong>
        <div className={styles.actions}>
          {canCloseDay ? (
            <button
              type="button"
              className={styles.action}
              onClick={onCloseDay}
              aria-label="Close day"
              title="Close day"
            >
              <Icon name="check" size={20} />
            </button>
          ) : null}
          <button
            type="button"
            className={styles.action}
            onClick={onSettings}
            aria-label="Settings"
            title="Settings"
          >
            <Icon name="settings" size={20} />
          </button>
        </div>
      </div>
      <DateNav date={date} today={today} onChange={onDate} />
    </>
  );
}
