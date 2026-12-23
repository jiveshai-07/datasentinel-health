// A small offline assistant: it matches a question to the closest known topic
// using TF-IDF and cosine similarity. No internet and no API key.
const pct = (x) => `${(100 * x).toFixed(1)}%`
const n = (x) => x.toLocaleString('en-IN')
const score = (q) => ((100 * q.clean_records) / q.total_records).toFixed(1)

const TOPICS = [
  ['hello', ['hello', 'hi', 'hey', 'good morning'], () => 'Hello! Ask me about the data, the model or how to use this app.'],
  ['help', ['what can you do', 'help me', 'what can i ask'], () => 'I can explain the quality results, the pipeline, the model, bias, drift, privacy and how to use the app.'],
  ['about', ['what is datasentinel', 'what is this app', 'purpose of this project', 'what problem does it solve'], () => 'DataSentinel Health checks patient data before an AI model learns from it, hides names and blocks bad batches.'],
  ['score', ['what is the quality score', 'how good is the data', 'data quality result'], (d) => `The quality score is ${score(d.quality)}: ${n(d.quality.clean_records)} of ${n(d.quality.total_records)} records passed every check.`],
  ['bad', ['how many bad records', 'quarantined records', 'why are records rejected', 'missing or invalid values'], (d) => `${n(d.quality.bad_records)} records were quarantined for missing or impossible values, such as an age group of 250 or a BMI of 900.`],
  ['duplicates', ['how many duplicates', 'duplicate records removed', 'repeated rows'], (d) => `${n(d.quality.duplicates_removed)} duplicate records were removed.`],
  ['pipeline', ['how does the pipeline work', 'how is data processed', 'explain the steps'], () => 'Records go into Kafka, Spark cleans them, a quality gate checks the batch, the model is trained and tracked in MLflow, and results are shown here.'],
  ['kafka', ['what is kafka', 'why use kafka', 'streaming'], () => 'Apache Kafka carries messages between programs. Here it receives patient records one by one.'],
  ['spark', ['what is spark', 'why use spark', 'batch processing'], () => 'Apache Spark processes large amounts of data. Here it removes duplicates and names and saves Parquet files.'],
  ['mlflow', ['what is mlflow', 'experiment tracking'], () => 'MLflow records each training run and its scores, so models can be compared.'],
  ['model', ['which model is best', 'how accurate is the model', 'model performance', 'roc auc'], (d) => {
    const m = d.model.models[d.model.best_model]
    return `The best model is ${d.model.best_model.replaceAll('_', ' ')}, with ROC AUC ${m.roc_auc} and recall ${pct(m.recall)}. ROC AUC of 0.5 is guessing and 1 is perfect.`
  }],
  ['recall', ['what is recall', 'meaning of recall'], () => 'Recall is the share of real diabetes cases that the model catches.'],
  ['bias', ['is the model biased', 'what is bias', 'fairness between men and women'], (d) => `Recall is ${pct(d.model.bias.female.recall)} for women and ${pct(d.model.bias.male.recall)} for men. A large gap would suggest bias.`],
  ['drift', ['what is data drift', 'has the data changed', 'what is psi'], () => 'Data drift means new data looks different from training data. It is measured with PSI; above 0.2 is a large change.'],
  ['federated', ['what is federated learning', 'do hospitals share data', 'federated model result'], (d) => d.federated
    ? `Three pretend hospitals train locally and share only model weights. The federated model has ROC AUC ${d.federated.federated_auc.toFixed(3)}; with all records together it is ${d.federated.central_auc.toFixed(3)}.`
    : 'Federated learning trains one model across sites by sharing model weights instead of records.'],
  ['privacy', ['is my data safe', 'do you upload my file', 'privacy', 'are names hidden'], () => 'Files are checked inside your browser and are not uploaded. Name, phone, email and address columns are hidden.'],
  ['check', ['how do i check a file', 'upload csv', 'download clean data'], () => 'Open Check, choose or drop a CSV file, then download the clean rows or the bad rows.'],
  ['predict', ['how is risk calculated', 'how does prediction work', 'what does predict do'], () => 'Predict uses a logistic regression with age group, sex, BMI, blood pressure and cholesterol. It is for study only.'],
  ['offline', ['does it work offline', 'install app on phone', 'use without internet'], () => 'Yes. Open the live site once while online, then choose Install app in Settings or Add to Home screen.'],
  ['theme', ['change theme', 'dark mode', 'change colour or text size', 'log out'], () => 'Open Settings to change theme, accent colour or text size, clear history or log out.'],
  ['dataset', ['which dataset', 'where is the data from', 'is this real patient data'], () => 'The public CDC Diabetes Health Indicators dataset. Names are made up and errors were added on purpose.'],
]

const STOP = new Set('a an the is are was of to in on it this that do does did can i you me my we for and or with how what which why please tell about'.split(' '))
const words = (text) => (text.toLowerCase().match(/[a-z]+/g) ?? [])
  .filter((w) => !STOP.has(w))
  .map((w) => (w.length > 4 ? w.replace(/(ing|ed|s)$/, '') : w))

const DOCS = TOPICS.flatMap(([id, examples]) => examples.map((e) => ({ id, w: words(e) })))
const idf = (w) => Math.log(1 + DOCS.length / (1 + DOCS.filter((d) => d.w.includes(w)).length))
const vector = (list) => list.reduce((v, w) => ({ ...v, [w]: (v[w] ?? 0) + idf(w) }), {})
const cosine = (a, b) => {
  const dot = Object.keys(a).reduce((s, k) => s + a[k] * (b[k] ?? 0), 0)
  const size = (v) => Math.hypot(...Object.values(v))
  return dot ? dot / (size(a) * size(b)) : 0
}

export function answer(question, data) {
  const text = question.toLowerCase()
  if (/suicid|kill myself|end my life|self.?harm/.test(text))
    return 'I am sorry you are going through this. Please talk to someone now: call Tele-MANAS on 14416 (India), or 112 in an emergency, and tell someone close to you.'
  if (/\b(symptom|medicine|medication|tablet|dose|insulin|pain|treatment|cure|diet)|do i have|my sugar/.test(text))
    return 'I cannot give medical advice. Please speak to a doctor. For an emergency in India, call 112.'
  const q = vector(words(text) .length ? words(text) : [text.trim()])
  let best = { id: null, s: 0 }
  for (const d of DOCS) {
    const s = cosine(q, vector(d.w))
    if (s > best.s) best = { id: d.id, s }
  }
  // greetings and very short questions such as "hi"
  if (/^(hi|hello|hey)\b/.test(text)) best = { id: 'hello', s: 1 }
  if (best.s < 0.35) return 'I do not know that yet. Try asking about the quality score, bad records, the model, bias, privacy or offline use.'
  return TOPICS.find(([id]) => id === best.id)[2](data)
}
