const HOW = [
  ['Collect', 'Patient records stream into Apache Kafka.'],
  ['Clean', 'Apache Spark finds missing, impossible and duplicate records and removes names.'],
  ['Protect the model', 'Bad batches are blocked before training.'],
  ['Learn and watch', 'Models are tracked in MLflow and checked for bias and data drift.'],
]
const STACK = ['Python', 'Apache Kafka', 'Apache Spark', 'Docker', 'scikit-learn', 'MLflow', 'React', 'PWA']
const FAQ = [
  ['Is my file uploaded anywhere?', 'No. Files are checked inside your browser.'],
  ['Does it work without internet?', 'Yes, after the installed app or website has been opened once online.'],
  ['Is the risk score medical advice?', 'No. It is a study model trained on survey data. Please ask a doctor about health concerns.'],
  ['What data was used?', 'The public CDC Diabetes Health Indicators dataset. Patient names were made up and errors were added on purpose.'],
  ['Are the results live?', 'No. They are exported from the last pipeline run.'],
]

export default function About() {
  return (
    <div className="grid two">
      <section className="card">
        <h2>The problem</h2>
        <p>An AI model learns whatever it is given. Wrong or repeated patient records can lead to wrong predictions.</p>
        <h2 className="gap">The solution</h2>
        <p>DataSentinel Health checks data first, keeps names private and blocks bad batches.</p>
      </section>
      <section className="card">
        <h2>How it works</h2>
        <ol className="steps">{HOW.map(([t, d]) => <li key={t}><b>{t}</b><p className="muted">{d}</p></li>)}</ol>
      </section>
      <section className="card">
        <h2>Built with</h2>
        <div className="chips">{STACK.map((s) => <span key={s} className="tag">{s}</span>)}</div>
      </section>
      <section className="card">
        <h2>Questions</h2>
        {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p className="muted">{a}</p></details>)}
      </section>
    </div>
  )
}
