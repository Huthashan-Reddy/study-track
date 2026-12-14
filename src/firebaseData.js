import {
  doc,
  onSnapshot,
  runTransaction,
} from 'firebase/firestore';
import accounts from './accounts';
import { db } from './firebase';

function topicsDocument() {
  return doc(db, 'studyDuo', 'shared', 'data', 'topics');
}

function progressDocument(accountId) {
  return doc(db, 'studyDuo', 'shared', 'progress', accountId);
}

function readCompletedIds(snapshot) {
  const completedTopicIds = snapshot.exists()
    ? snapshot.data().completedTopicIds
    : [];
  return Array.isArray(completedTopicIds)
    ? completedTopicIds.filter((topicId) => typeof topicId === 'string')
    : [];
}

export function initializeSharedData(seedTopics, seedProgress) {
  const topicRef = topicsDocument();
  const progressRefs = accounts.map((account) => progressDocument(account.id));

  return runTransaction(db, async (transaction) => {
    const topicSnapshot = await transaction.get(topicRef);
    const progressSnapshots = [];
    for (const progressRef of progressRefs) {
      progressSnapshots.push(await transaction.get(progressRef));
    }

    if (!topicSnapshot.exists()) {
      transaction.set(topicRef, { items: seedTopics });
    }
    progressSnapshots.forEach((snapshot, index) => {
      if (!snapshot.exists()) {
        const accountId = accounts[index].id;
        transaction.set(progressRefs[index], {
          completedTopicIds: seedProgress[accountId] || [],
        });
      }
    });
  });
}

export function subscribeToSharedData({ onTopics, onProgress, onError }) {
  const unsubscribeTopics = onSnapshot(
    topicsDocument(),
    (snapshot) => {
      const items = snapshot.exists() ? snapshot.data().items : [];
      onTopics(Array.isArray(items) ? items : []);
    },
    onError
  );
  const unsubscribeProgress = accounts.map((account) =>
    onSnapshot(
      progressDocument(account.id),
      (snapshot) => onProgress(account.id, readCompletedIds(snapshot)),
      onError
    )
  );

  return () => {
    unsubscribeTopics();
    unsubscribeProgress.forEach((unsubscribe) => unsubscribe());
  };
}

export function saveTopic(topic) {
  const topicRef = topicsDocument();

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(topicRef);
    const items = snapshot.exists() && Array.isArray(snapshot.data().items)
      ? snapshot.data().items
      : [];
    const existingIndex = items.findIndex((item) => item.id === topic.id);
    const updatedItems = existingIndex === -1
      ? [...items, topic]
      : items.map((item, index) => index === existingIndex ? topic : item);

    transaction.set(topicRef, { items: updatedItems });
    return updatedItems;
  });
}

export function deleteTopic(topicId) {
  const topicRef = topicsDocument();
  const progressRefs = accounts.map((account) => progressDocument(account.id));

  return runTransaction(db, async (transaction) => {
    const topicSnapshot = await transaction.get(topicRef);
    const progressSnapshots = [];
    for (const progressRef of progressRefs) {
      progressSnapshots.push(await transaction.get(progressRef));
    }

    const items = topicSnapshot.exists() && Array.isArray(topicSnapshot.data().items)
      ? topicSnapshot.data().items
      : [];
    const updatedItems = items.filter((topic) => topic.id !== topicId);
    const updatedProgress = {};

    transaction.set(topicRef, { items: updatedItems });
    progressSnapshots.forEach((snapshot, index) => {
      const accountId = accounts[index].id;
      updatedProgress[accountId] = readCompletedIds(snapshot)
        .filter((completedId) => completedId !== topicId);
      transaction.set(progressRefs[index], {
        completedTopicIds: updatedProgress[accountId],
      });
    });

    return { topics: updatedItems, progress: updatedProgress };
  });
}

export function toggleTopicProgress(accountId, topicId) {
  const progressRef = progressDocument(accountId);

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(progressRef);
    const currentIds = readCompletedIds(snapshot);
    const updatedIds = currentIds.includes(topicId)
      ? currentIds.filter((completedId) => completedId !== topicId)
      : [...currentIds, topicId];

    transaction.set(progressRef, { completedTopicIds: updatedIds });
    return updatedIds;
  });
}

export function resetTopicProgress(accountId) {
  return runTransaction(db, async (transaction) => {
    transaction.set(progressDocument(accountId), { completedTopicIds: [] });
    return [];
  });
}
