import styles from "./Header.module.css";

const TABS = [
  ["offers", "Offers"],
  ["results", "Results"],
  ["settings", "Settings"],
];

export default function Header({ screen, onNavigate }) {
  return (
    <header className={styles.header}>
      <h1 className={styles.title}>Haul Math</h1>
      <nav className={styles.tabs} aria-label="Screens">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" aria-current={screen === key ? "page" : undefined}
            onClick={() => onNavigate(key)}>
            {label}
          </button>
        ))}
      </nav>
    </header>
  );
}
