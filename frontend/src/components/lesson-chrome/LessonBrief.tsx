import styles from './LessonBrief.module.css';
import TryItButton from './TryItButton';

export interface LessonBriefProps {
  eyebrow: string[];
  title: string;
  goal?: string;
  task: string;
  predict?: string;
  code?: string;
  tryCode?: string;
  filename?: string;
  langTag?: string;
  tests?: string[];
  reflect?: string;
}

export default function LessonBrief({
  eyebrow,
  title,
  goal,
  task,
  predict,
  code,
  tryCode,
  filename = 'main.py',
  langTag = 'PYTHON 3',
  tests = [],
  reflect,
}: LessonBriefProps) {
  return (
    <article className={styles.brief} data-gh-flow-card="">
      <p className={styles.eyebrow}>
        {eyebrow.map((part, i) => (
          <span key={i}>
            {i > 0 && <span className={styles.sep} aria-hidden="true">/</span>}
            {part}
          </span>
        ))}
      </p>
      <h1 className={styles.title}>{title}</h1>
      {goal && <p className={styles.goal}>{goal}</p>}

      <section className={styles.task}>
        <h2 className={styles.label}>Nhiệm vụ</h2>
        <p className={styles.taskText}>{task}</p>
      </section>

      {predict && (
        <section className={styles.predict}>
          <h2 className={styles.predictLabel}>Dự đoán</h2>
          <p className={styles.predictText}>{predict}</p>
        </section>
      )}

      {code !== undefined && (
        <section className={styles.code} aria-label={`Khung code ${filename}`}>
          <div className={styles.codeBar}>
            <span>{filename}</span>
            <span>{langTag}</span>
          </div>
          <pre className={styles.codeBody}>{code}</pre>
        </section>
      )}
      <TryItButton code={tryCode} />

      {tests.length > 0 && (
        <section className={styles.tests}>
          <h2 className={styles.testsLabel}>Ca kiểm tra công khai</h2>
          <ol className={styles.testList}>
            {tests.map((row, i) => (
              <li key={i}>
                <span className={styles.testNo}>{String(i + 1).padStart(2, '0')}</span>
                {row}
              </li>
            ))}
          </ol>
        </section>
      )}

      {reflect && (
        <section className={styles.reflect}>
          <h2 className={styles.reflectLabel}>Tự trả lời trước khi xem đáp án</h2>
          <p className={styles.reflectText}>{reflect}</p>
        </section>
      )}
    </article>
  );
}
