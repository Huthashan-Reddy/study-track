import React, { useEffect, useMemo, useState } from 'react';
import accounts from './accounts';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth, firebaseConfigured } from './firebase';
import {
  deleteTopic as deleteSharedTopic,
  initializeSharedData,
  resetTopicProgress,
  saveTopic as saveSharedTopic,
  subscribeToSharedData,
  toggleTopicProgress,
} from './firebaseData';

const STORAGE_KEYS = {
  topics: 'study-duo.topics.v3',
  progress: (accountId) => `study-duo.progress.${accountId}`,
};

const DEFAULT_TOPICS = [
  { category: 'Numerical Ability', name: 'Number systems' },
  { category: 'Numerical Ability', name: 'Factors and multiples' },
  { category: 'Numerical Ability', name: 'Simplification' },
  { category: 'Numerical Ability', name: 'Approximation' },
  { category: 'Numerical Ability', name: 'Percentages' },
  { category: 'Numerical Ability', name: 'Ratios and proportions' },
  { category: 'Numerical Ability', name: 'Averages' },
  { category: 'Numerical Ability', name: 'Partnership' },
  { category: 'Numerical Ability', name: 'Profit and loss' },
  { category: 'Numerical Ability', name: 'Simple interest' },
  { category: 'Numerical Ability', name: 'Compound interest' },
  { category: 'Numerical Ability', name: 'Mixtures and allegations' },
  { category: 'Numerical Ability', name: 'Time and work' },
  { category: 'Numerical Ability', name: 'Pipes and cisterns' },
  { category: 'Numerical Ability', name: 'Time, speed, and distance' },
  { category: 'Numerical Ability', name: 'Trains' },
  { category: 'Numerical Ability', name: 'Boats' },
  { category: 'Numerical Ability', name: 'Ages' },
  { category: 'Numerical Ability', name: 'Algebra' },
  { category: 'Numerical Ability', name: 'Equations' },
  { category: 'Numerical Ability', name: 'Progressions' },
  { category: 'Numerical Ability', name: 'Geometry' },
  { category: 'Numerical Ability', name: 'Mensuration' },
  { category: 'Numerical Ability', name: 'Permutations' },
  { category: 'Numerical Ability', name: 'Combinations' },
  { category: 'Numerical Ability', name: 'Probability' },
  { category: 'Numerical Ability', name: 'Statistics' },
  { category: 'Numerical Ability', name: 'Data interpretation' },
  { category: 'Verbal Ability', name: 'Reading comprehension' },
  { category: 'Verbal Ability', name: 'Passage recall' },
  { category: 'Verbal Ability', name: 'Tenses' },
  { category: 'Verbal Ability', name: 'Articles' },
  { category: 'Verbal Ability', name: 'Prepositions' },
  { category: 'Verbal Ability', name: 'Subject-verb agreement' },
  { category: 'Verbal Ability', name: 'Sentence correction' },
  { category: 'Verbal Ability', name: 'Fill-in-the-blanks' },
  { category: 'Verbal Ability', name: 'Sentence completion' },
  { category: 'Verbal Ability', name: 'Vocabulary in context' },
  { category: 'Verbal Ability', name: 'Idioms' },
  { category: 'Verbal Ability', name: 'Synonyms' },
  { category: 'Verbal Ability', name: 'Antonyms' },
  { category: 'Verbal Ability', name: 'Sentence ordering' },
  { category: 'Verbal Ability', name: 'Word ordering' },
  { category: 'Verbal Ability', name: 'Email writing' },
  { category: 'Reasoning Ability', name: 'Number series' },
  { category: 'Reasoning Ability', name: 'Letter series' },
  { category: 'Reasoning Ability', name: 'Analogies' },
  { category: 'Reasoning Ability', name: 'Classification' },
  { category: 'Reasoning Ability', name: 'Coding-decoding' },
  { category: 'Reasoning Ability', name: 'Blood relations' },
  { category: 'Reasoning Ability', name: 'Directions' },
  { category: 'Reasoning Ability', name: 'Order' },
  { category: 'Reasoning Ability', name: 'Ranking' },
  { category: 'Reasoning Ability', name: 'Clocks' },
  { category: 'Reasoning Ability', name: 'Calendars' },
  { category: 'Reasoning Ability', name: 'Seating arrangements' },
  { category: 'Reasoning Ability', name: 'Grouping puzzles' },
  { category: 'Reasoning Ability', name: 'Data sufficiency' },
  { category: 'Reasoning Ability', name: 'Syllogisms' },
  { category: 'Reasoning Ability', name: 'Statements' },
  { category: 'Reasoning Ability', name: 'Assumptions' },
  { category: 'Reasoning Ability', name: 'Conclusions' },
  { category: 'Reasoning Ability', name: 'Visual reasoning' },
  { category: 'Reasoning Ability', name: 'Spatial reasoning' },
].map((topic, index) => ({ ...topic, id: `aptitude-v3-${index + 1}` }));

function readStoredValue(key, fallback) {
  try {
    const stored = window.localStorage.getItem(key);
    return stored === null ? fallback : JSON.parse(stored);
  } catch (error) {
    console.error(`Unable to read Study Duo data for "${key}".`, error);
    return fallback;
  }
}

function loadTopics() {
  const savedTopics = readStoredValue(STORAGE_KEYS.topics, DEFAULT_TOPICS);
  if (!Array.isArray(savedTopics)) return DEFAULT_TOPICS;
  return savedTopics.filter(
    (topic) =>
      topic &&
      typeof topic.id === 'string' &&
      typeof topic.name === 'string'
  );
}

function loadProgress(account, topics) {
  const saved = readStoredValue(STORAGE_KEYS.progress(account.id), null);
  if (Array.isArray(saved)) {
    const validTopicIds = new Set(topics.map((topic) => topic.id));
    return saved.filter((topicId) => validTopicIds.has(topicId));
  }
  return topics
    .slice(0, account.defaultCompleted)
    .map((topic) => topic.id);
}

function getInitialProgress(topics) {
  return accounts.reduce((progress, account) => {
    progress[account.id] = loadProgress(account, topics);
    return progress;
  }, {});
}

function makeTopicId() {
  return `topic-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function percentComplete(completed, total) {
  return total === 0 ? 0 : Math.round((completed / total) * 100);
}

function getSharedDataErrorMessage(error) {
  if (error && error.code === 'permission-denied') {
    return 'Firestore denied access. Publish firestore.rules and confirm its allowed account emails match Firebase Authentication.';
  }
  if (error && error.code) {
    return `Unable to load shared study data (${error.code}). Check Firestore setup and your connection.`;
  }
  return 'Unable to load shared study data. Check Firestore setup and your connection.';
}

function BookMark() {
  return (
    <svg
      className="brand-book"
      viewBox="0 0 52 52"
      role="img"
      aria-label="Open book"
    >
      <path
        d="M26 14C19 7 11 8 5 10v29c8-2 15-1 21 5 6-6 13-7 21-5V10c-6-2-14-3-21 4Z"
        fill="currentColor"
        opacity=".16"
      />
      <path
        d="M26 14C19 7 11 8 5 10v29c8-2 15-1 21 5 6-6 13-7 21-5V10c-6-2-14-3-21 4Z"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2.8"
      />
      <path
        d="M26 14v30M12 17c4 0 8 1 11 3m-11 5c4 0 8 1 11 3m17-11c-4 0-8 1-11 3m11 5c-4 0-8 1-11 3"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2.4"
      />
    </svg>
  );
}

function Avatar({ name, tone }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <div className={`avatar avatar-${tone}`} aria-label={`${name}'s avatar`}>
      {initials}
    </div>
  );
}

function ProgressCard({ account, completed, total, tone, label }) {
  const percentage = percentComplete(completed.length, total);

  return (
    <section className={`top-progress-card top-progress-${tone}`}>
      <Avatar name={account.name} tone={tone} />
      <div className="top-progress-copy">
        <div className="top-progress-label">{label}</div>
        <div className="top-progress-name">{account.name}</div>
        <div className="top-progress-count">
          <strong>{completed.length}</strong> / {total} topics
        </div>
        <div
          className="top-progress-track"
          role="progressbar"
          aria-label={`${account.name}'s progress`}
          aria-valuenow={percentage}
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <span style={{ width: `${percentage}%` }} />
        </div>
      </div>
      <strong className="top-progress-percentage">{percentage}%</strong>
    </section>
  );
}

function ProgressPanel({
  account,
  topics,
  completedIds,
  tone,
  isEditable,
  onToggleTopic,
  onReset,
}) {
  const percentage = percentComplete(completedIds.length, topics.length);
  const completedSet = new Set(completedIds);
  const currentIndex = topics.findIndex((topic) => !completedSet.has(topic.id));
  const allDone = topics.length > 0 && currentIndex === -1;

  return (
    <section className={`panel progress-panel panel-${tone}`}>
      <div className="panel-heading">
        <div>
          <p className="eyebrow">{isEditable ? 'YOUR LEARNING PATH' : 'STUDY PARTNER'}</p>
          <h2>{isEditable ? 'Your Study Progress' : "Friend's Study Progress"}</h2>
        </div>
        <span className={`role-chip role-${tone}`}>
          {isEditable ? 'You' : 'Friend'}
        </span>
      </div>

      <div className="profile-strip">
        <Avatar name={account.name} tone={tone} />
        <div className="profile-identity">
          <strong>{account.name}</strong>
          <span>{isEditable ? 'Your personal checklist' : 'Independent progress'}</span>
        </div>
        <span className={`profile-total total-${tone}`}>
          {topics.length} <small>topics</small>
        </span>
      </div>

      {allDone && (
        <div className="completion-celebration" role="status">
          <span aria-hidden="true">✦</span> All topics complete. Amazing work!{' '}
          <span aria-hidden="true">✦</span>
        </div>
      )}

      {topics.length === 0 ? (
        <div className="empty-path">
          <span className="empty-path-icon" aria-hidden="true">✧</span>
          <p>Your learning path is ready when you are.</p>
          {isEditable && <small>Add a topic to get started.</small>}
        </div>
      ) : (
        <ol className="learning-path">
          {topics.map((topic, index) => {
            const isCompleted = completedSet.has(topic.id);
            const isCurrent = index === currentIndex;
            const statusClass = isCompleted
              ? 'path-completed'
              : isCurrent
                ? 'path-current'
                : 'path-upcoming';
            const label = isCompleted
              ? `${topic.name}, completed`
              : isCurrent
                ? `${topic.name}, current topic`
                : `${topic.name}, upcoming`;

            return (
              <li
                className={`learning-step ${statusClass}`}
                key={topic.id}
                aria-current={isCurrent ? 'step' : undefined}
              >
                {isEditable ? (
                  <button
                    className="path-marker"
                    type="button"
                    onClick={() => onToggleTopic(topic.id)}
                    aria-label={
                      isCompleted
                        ? `Mark ${topic.name} as not completed`
                        : `Mark ${topic.name} as completed`
                    }
                  >
                    {isCompleted ? '✓' : isCurrent ? '›' : ''}
                  </button>
                ) : (
                  <span className="path-marker" aria-hidden="true">
                    {isCompleted ? '✓' : isCurrent ? '›' : ''}
                  </span>
                )}
                <span className="step-name" title={label}>{topic.name}</span>
                {isCurrent && <span className="current-label">Current</span>}
              </li>
            );
          })}
        </ol>
      )}

      <div className="panel-footer">
        <div className="footer-stat">
          <span className="footer-stat-icon" aria-hidden="true">
            {tone === 'blue' ? '⚑' : '⚑'}
          </span>
          <span>
            <small>Completed</small>
            <strong>{completedIds.length}</strong>
          </span>
        </div>
        <div className="footer-divider" />
        <div className="footer-stat">
          <span className={`footer-stat-icon target-${tone}`} aria-hidden="true">◎</span>
          <span>
            <small>Pending</small>
            <strong>{topics.length - completedIds.length}</strong>
          </span>
        </div>
        <div
          className={`progress-ring ring-${tone}`}
          style={{ '--progress': `${percentage * 3.6}deg` }}
          role="img"
          aria-label={`${percentage}% complete`}
        >
          <span>{percentage}%</span>
        </div>
      </div>
      {isEditable && (
        <button className="reset-button" type="button" onClick={onReset}>
          Reset my progress
        </button>
      )}
    </section>
  );
}

function TopicList({ topics, myCompleted, friendCompleted, currentTopicId, onEdit, onDelete }) {
  const mySet = new Set(myCompleted);
  const friendSet = new Set(friendCompleted);

  return (
    <section className="panel topics-panel">
      <div className="topics-illustration">
        <BookMark />
        <span className="sparkle sparkle-one" aria-hidden="true">✦</span>
        <span className="sparkle sparkle-two" aria-hidden="true">✧</span>
      </div>
      <p className="eyebrow topics-eyebrow">YOUR SHARED STUDY PLAN</p>
      <h2>Aptitude <span>– Topics</span></h2>
      <p className="topics-caption">One topic list, two independent journeys</p>

      {topics.length === 0 ? (
        <div className="topics-empty">
          <span aria-hidden="true">✎</span>
          <strong>No topics just yet</strong>
          <p>Add your first topic to build your shared learning path.</p>
        </div>
      ) : (
        <ol className="topic-list">
          {topics.map((topic, index) => {
            const mine = mySet.has(topic.id);
            const friend = friendSet.has(topic.id);
            const current = topic.id === currentTopicId;
            const showCategory =
              topic.category &&
              (index === 0 || topics[index - 1].category !== topic.category);

            return (
              <React.Fragment key={topic.id}>
                {showCategory && (
                  <li className="topic-category-heading">{topic.category}</li>
                )}
                <li className={`topic-row${current ? ' topic-row-current' : ''}`}>
                  <span className="topic-number">{index + 1}</span>
                  <div className="topic-row-copy">
                    <span className="topic-name">{topic.name}</span>
                    <span className="topic-statuses">
                      <span className={mine ? 'status-done status-you' : 'status-waiting'}>
                        {mine ? '✓' : '·'} You
                      </span>
                      <span className={friend ? 'status-done status-friend' : 'status-waiting'}>
                        {friend ? '✓' : '·'} Friend
                      </span>
                      {current && <span className="status-current">Current</span>}
                    </span>
                  </div>
                  <div className="topic-actions">
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => onEdit(topic)}
                      aria-label={`Edit ${topic.name}`}
                      title="Edit topic"
                    >
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="m13.8 3.2 3 3-9.5 9.5-4 1 1-4 9.5-9.5Zm-2 2 3 3" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="icon-button icon-button-delete"
                      onClick={() => onDelete(topic)}
                      aria-label={`Delete ${topic.name}`}
                      title="Delete topic"
                    >
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M4.5 6h11m-9.5 0 .6 10h6.8l.6-10M8 6V4h4v2m-3 3v4m2-4v4" />
                      </svg>
                    </button>
                  </div>
                </li>
              </React.Fragment>
            );
          })}
        </ol>
      )}

      <div className="topics-legend">
        <span><i className="legend-dot legend-purple" /> Your progress</span>
        <span><i className="legend-dot legend-blue" /> Friend's progress</span>
      </div>
      <p className="local-note">
        <span aria-hidden="true">◉</span> Saved to the cloud · live sync across devices
      </p>
    </section>
  );
}

function TopicDialog({ topic, onSave, onClose }) {
  const [name, setName] = useState(topic ? topic.name : '');
  const [error, setError] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Enter a topic name to continue.');
      return;
    }
    onSave(trimmedName);
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="topic-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="topic-dialog-title"
      >
        <button className="dialog-close" type="button" onClick={onClose} aria-label="Close dialog">
          ×
        </button>
        <span className="dialog-icon" aria-hidden="true">{topic ? '✎' : '＋'}</span>
        <p className="eyebrow">SHARED STUDY PLAN</p>
        <h2 id="topic-dialog-title">{topic ? 'Edit topic' : 'Add a new topic'}</h2>
        <p className="dialog-description">
          {topic
            ? 'Update the topic name for both learning paths.'
            : 'Your new topic will be added to both learning paths.'}
        </p>
        <form onSubmit={handleSubmit}>
          <label htmlFor="topic-name">Topic name</label>
          <input
            autoFocus
            id="topic-name"
            maxLength="100"
            onChange={(event) => {
              setName(event.target.value);
              setError('');
            }}
            placeholder="e.g. Reading Comprehension"
            value={name}
          />
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-actions">
            <button type="button" className="button button-quiet" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="button button-primary">
              {topic ? 'Save changes' : 'Add topic'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function Login({ onLogin, error }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    onLogin(username.trim(), password);
  }

  return (
    <main className="login-page">
      <div className="login-glow login-glow-one" />
      <div className="login-glow login-glow-two" />
      <section className="login-card">
        <div className="login-brand">
          <div className="login-brand-icon"><BookMark /></div>
          <span>Study Duo</span>
          <span className="brand-heart" aria-hidden="true">♥</span>
        </div>
        <p className="login-tagline">Learn Together, Grow Together</p>
        <div className="login-divider" />
        <h1>Welcome back</h1>
        <p className="login-intro">Sign in to pick up where your learning journey left off.</p>
        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="username">Username</label>
          <input
            autoComplete="username"
            id="username"
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Enter SH or HS"
            required
            value={username}
          />
          <label htmlFor="password">Password</label>
          <input
            autoComplete="current-password"
            id="password"
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            required
            type="password"
            value={password}
          />
          {error && <p className="form-error login-error" role="alert">{error}</p>}
          <button type="submit" className="button button-primary login-submit">
            Sign in <span aria-hidden="true">→</span>
          </button>
        </form>
        <p className="login-security-note">
          Sign in with SH or HS, not the Firebase email address.
        </p>
      </section>
      <p className="login-footer">A little progress, together, goes a long way.</p>
    </main>
  );
}

function App() {
  const [topics, setTopics] = useState(loadTopics);
  const [progressByAccount, setProgressByAccount] = useState(() =>
    getInitialProgress(topics)
  );
  const [loggedInId, setLoggedInId] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [loginError, setLoginError] = useState(
    firebaseConfigured ? '' : 'Firebase is not configured. Follow FIREBASE_SETUP.md to connect this app.'
  );
  const [storageError, setStorageError] = useState('');
  const [dialogTopic, setDialogTopic] = useState(null);
  const [isAddingTopic, setIsAddingTopic] = useState(false);

  useEffect(() => {
    if (!firebaseConfigured) {
      setAuthReady(true);
      return undefined;
    }

    return onAuthStateChanged(
      auth,
      (user) => {
        const account = accounts.find(
          (candidate) =>
            candidate.authEmail === user?.email?.toLowerCase()
        );
        setLoggedInId(account ? account.id : null);
        setAuthReady(true);
      },
      (error) => {
        console.error('Unable to check the Firebase sign-in state.', error);
        setLoginError('Unable to connect to Firebase. Check your connection and configuration.');
        setAuthReady(true);
      }
    );
  }, []);

  useEffect(() => {
    if (!firebaseConfigured || !loggedInId) return undefined;

    let active = true;
    let unsubscribe = () => {};
    const seedTopics = loadTopics();

    initializeSharedData(seedTopics, getInitialProgress(seedTopics))
      .then(() => {
        if (!active) return;
        unsubscribe = subscribeToSharedData({
          onTopics: setTopics,
          onProgress: (accountId, completedTopicIds) => {
            setProgressByAccount((current) => ({
              ...current,
              [accountId]: completedTopicIds,
            }));
          },
          onError: (error) => {
            console.error('Unable to receive live Study Duo updates.', error);
            setStorageError(getSharedDataErrorMessage(error));
          },
        });
      })
      .catch((error) => {
        console.error('Unable to initialize shared Study Duo data.', error);
        setStorageError(getSharedDataErrorMessage(error));
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [loggedInId]);

  const loggedInAccount = accounts.find((account) => account.id === loggedInId);
  const friendAccount = accounts.find((account) => account.id !== loggedInId);
  const myCompleted = loggedInId ? progressByAccount[loggedInId] || [] : [];
  const friendCompleted = friendAccount
    ? progressByAccount[friendAccount.id] || []
    : [];
  const currentTopicId = useMemo(() => {
    const completed = new Set(myCompleted);
    const current = topics.find((topic) => !completed.has(topic.id));
    return current ? current.id : null;
  }, [myCompleted, topics]);

  async function handleLogin(username, password) {
    if (!firebaseConfigured) {
      setLoginError('Firebase is not configured. Follow FIREBASE_SETUP.md before signing in.');
      return;
    }

    const account = accounts.find((candidate) =>
      candidate.username.toLowerCase() === username.toLowerCase() ||
      candidate.name.toLowerCase() === username.toLowerCase()
    );
    if (!account) {
      setLoginError('That username and password do not match an account.');
      return;
    }

    try {
      await signInWithEmailAndPassword(auth, account.authEmail, password);
      setLoginError('');
    } catch (error) {
      console.error('Firebase sign-in failed.', error);
      setLoginError(
        error.code === 'auth/invalid-credential' ||
        error.code === 'auth/user-not-found' ||
        error.code === 'auth/wrong-password'
          ? 'That username and password do not match an account.'
          : 'Unable to sign in. Check your Firebase setup and try again.'
      );
    }
  }

  async function handleLogout() {
    try {
      await signOut(auth);
      setLoginError('');
    } catch (error) {
      console.error('Unable to sign out of Firebase.', error);
      setStorageError('Unable to sign out. Check your connection and try again.');
    }
  }

  async function handleSaveTopic(name) {
    const updatedTopic = dialogTopic
      ? { ...dialogTopic, name }
      : { id: makeTopicId(), name };

    try {
      const updatedTopics = await saveSharedTopic(updatedTopic);
      setTopics(updatedTopics);
      setDialogTopic(null);
      setIsAddingTopic(false);
      setStorageError('');
    } catch (error) {
      console.error('Unable to save the shared topic.', error);
      setStorageError('The topic could not be saved. Check your connection and try again.');
    }
  }

  async function handleDeleteTopic(topic) {
    if (!window.confirm(`Delete "${topic.name}" from the shared study plan?`)) {
      return;
    }

    try {
      const result = await deleteSharedTopic(topic.id);
      setTopics(result.topics);
      setProgressByAccount(result.progress);
      setStorageError('');
    } catch (error) {
      console.error('Unable to delete the shared topic.', error);
      setStorageError('The topic could not be deleted. Check your connection and try again.');
    }
  }

  async function handleToggleMyTopic(topicId) {
    try {
      const updatedIds = await toggleTopicProgress(loggedInId, topicId);
      setProgressByAccount((current) => ({
        ...current,
        [loggedInId]: updatedIds,
      }));
      setStorageError('');
    } catch (error) {
      console.error('Unable to update topic progress.', error);
      setStorageError('Progress could not be updated. Check your connection and try again.');
    }
  }

  async function handleResetProgress() {
    if (!window.confirm(`Reset all of ${loggedInAccount.name}'s completed topics?`)) {
      return;
    }

    try {
      const updatedIds = await resetTopicProgress(loggedInId);
      setProgressByAccount((current) => ({
        ...current,
        [loggedInId]: updatedIds,
      }));
      setStorageError('');
    } catch (error) {
      console.error('Unable to reset topic progress.', error);
      setStorageError('Progress could not be reset. Check your connection and try again.');
    }
  }

  if (!authReady) {
    return (
      <main className="login-page">
        <section className="login-card"><p>Connecting to Study Duo…</p></section>
      </main>
    );
  }

  if (!loggedInAccount || !friendAccount) {
    return <Login onLogin={handleLogin} error={loginError} />;
  }

  const today = new Intl.DateTimeFormat('en', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  return (
    <main className="dashboard-shell">
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark"><BookMark /></div>
          <div>
            <div className="brand-title">Study Duo <span aria-hidden="true">♥</span></div>
            <p>Learn Together, Grow Together</p>
          </div>
        </div>
        <div className="header-actions">
          <div className="date-pill">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <rect x="3" y="5" width="14" height="12" rx="2" />
              <path d="M6.5 3v4M13.5 3v4M3 9h14m-9 3h2v2H8z" />
            </svg>
            <span>{today}</span>
          </div>
          <button className="button button-primary add-topic-button" onClick={() => setIsAddingTopic(true)} type="button">
            <span aria-hidden="true">＋</span> Add Topic
          </button>
          <button className="logout-button" onClick={handleLogout} type="button">
            Log out <span aria-hidden="true">↗</span>
          </button>
        </div>
      </header>

      {storageError && (
        <div className="storage-alert" role="alert">
          <span>{storageError}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => setStorageError('')}>×</button>
        </div>
      )}

      <section className="overview-row" aria-label="Study overview">
        <ProgressCard
          account={loggedInAccount}
          completed={myCompleted}
          total={topics.length}
          tone="purple"
          label="MY PROGRESS"
        />
        <div className="shared-plan-badge">
          <span className="sync-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M20 7v5h-5M4 17v-5h5m8-3a6 6 0 0 0-10-2L4 9m16 6-3 2a6 6 0 0 1-10-2" />
            </svg>
          </span>
          <strong>Shared Study Plan</strong>
          <small>Same topics · Same order · Separate progress</small>
        </div>
        <ProgressCard
          account={friendAccount}
          completed={friendCompleted}
          total={topics.length}
          tone="blue"
          label="FRIEND'S PROGRESS"
        />
      </section>

      <div className="dashboard-grid">
        <ProgressPanel
          account={loggedInAccount}
          topics={topics}
          completedIds={myCompleted}
          tone="purple"
          isEditable
          onToggleTopic={handleToggleMyTopic}
          onReset={handleResetProgress}
        />
        <TopicList
          topics={topics}
          myCompleted={myCompleted}
          friendCompleted={friendCompleted}
          currentTopicId={currentTopicId}
          onEdit={setDialogTopic}
          onDelete={handleDeleteTopic}
        />
        <ProgressPanel
          account={friendAccount}
          topics={topics}
          completedIds={friendCompleted}
          tone="blue"
          isEditable={false}
          onToggleTopic={() => {}}
          onReset={() => {}}
        />
      </div>

      <footer className="dashboard-footer">
        <span>Small steps make big strides.</span>
        <span>Signed in as <strong>{loggedInAccount.name}</strong></span>
      </footer>

      {(isAddingTopic || dialogTopic) && (
        <TopicDialog
          topic={dialogTopic}
          onSave={handleSaveTopic}
          onClose={() => {
            setDialogTopic(null);
            setIsAddingTopic(false);
          }}
        />
      )}
    </main>
  );
}

export default App;
