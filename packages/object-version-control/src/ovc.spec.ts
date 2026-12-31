import { describe, expect, it } from 'vitest'

import { ObjectVersionControl } from './ovc'

describe('ObjectVersionControl', () => {
  it('should commit and retrieve snapshots', () => {
    const ovc = ObjectVersionControl.create()
    // Commit a snapshot
    const commitHash1 = ovc.commit({ key: 'value' })

    // Retrieve the snapshot and commit
    const commit1 = ovc.getCommit(commitHash1)
    expect(commit1).toEqual({
      hash: commitHash1,
      parents: [],
      timestamp: expect.any(Number),
      snapshotHash: expect.any(String),
    })
    const snapshot1 = ovc.getSnapshot(commit1.snapshotHash)
    expect(snapshot1).toEqual({
      hash: expect.any(String),
      data: { key: 'value' },
    })
    expect(ovc.getHead()).toEqual(commit1)
    expect(ovc.getCurrentData()).toEqual({ key: 'value' })

    // Commit another snapshot
    const commitHash2 = ovc.commit({ key: 'value', newKey: 'newValue' })
    // Retrieve the new snapshot and commit
    const commit2 = ovc.getCommit(commitHash2)
    expect(commit2).toEqual({
      hash: commitHash2,
      parents: [commitHash1],
      timestamp: expect.any(Number),
      snapshotHash: expect.any(String),
    })
    const snapshot2 = ovc.getSnapshot(commit2.snapshotHash)
    expect(snapshot2).toEqual({
      hash: expect.any(String),
      data: { key: 'value', newKey: 'newValue' },
    })
    expect(ovc.getHead()).toEqual(commit2)
    expect(ovc.getCurrentData()).toEqual({ key: 'value', newKey: 'newValue' })

    // commit1 should still be the same
    expect(ovc.getCommit(commitHash1)).toEqual(commit1)
    expect(ovc.getSnapshot(commit1.snapshotHash)).toEqual(snapshot1)
  })

  it("doesn't mutate the snapshot data", () => {
    const ovc = ObjectVersionControl.create()
    const snapshotData = { key: 'value' }
    const commitHash = ovc.commit(snapshotData)
    const commit1 = ovc.getCommit(commitHash)
    const snapshot = ovc.getSnapshot(commit1.snapshotHash)
    expect(snapshot.data).toEqual(snapshotData)
    snapshot.data = { key: 'newValue' }
    // The snapshot data should not be mutated
    const commit1New = ovc.getCommit(commitHash)
    const snapshotNew = ovc.getSnapshot(commit1New.snapshotHash)
    expect(snapshotNew.data).toEqual(snapshotData)
  })

  it("doesn't mutate the commit data", () => {
    const ovc = ObjectVersionControl.create()
    const commitData = { key: 'value' }
    const commitHash = ovc.commit(commitData)
    const commit = ovc.getCommit(commitHash)
    const snapshot = ovc.getSnapshot(commit.snapshotHash)
    expect(commit.snapshotHash).toEqual(snapshot.hash)
    commit.snapshotHash = 'non-existent'
    // The commit data should not be mutated
    const commit2 = ovc.getCommit(commitHash)
    const snapshot2 = ovc.getSnapshot(commit2.snapshotHash)
    expect(commit2.snapshotHash).toEqual(snapshot2.hash)
  })

  it('should checkout a commit', () => {
    const ovc = ObjectVersionControl.create()
    const commitHash1 = ovc.commit({ key: 'value' })
    const commitHash2 = ovc.commit({ key: 'value', newKey: 'newValue' })
    const commit1 = ovc.getCommit(commitHash1)
    const commit2 = ovc.getCommit(commitHash2)
    expect(ovc.getHead()).toEqual(commit2)

    // switch to commit1
    ovc.checkout(commitHash1)
    expect(ovc.getHead()).toEqual(commit1)
  })

  it('should push all commits to another OVC', () => {
    const ovc1 = ObjectVersionControl.create()
    const ovc2 = ObjectVersionControl.create()
    const commitHash1 = ovc1.commit({ key: 'value' })
    ovc1.pushAllCommits(ovc2)
    const ovc2Commit1 = ovc2.getCommit(commitHash1)
    const ovc1Commit1 = ovc1.getCommit(commitHash1)
    expect(ovc2Commit1).toEqual(ovc1Commit1)
    const snapshot1 = ovc1.getSnapshot(ovc2Commit1.snapshotHash)
    const snapshot2 = ovc2.getSnapshot(ovc2Commit1.snapshotHash)
    expect(snapshot1).toEqual(snapshot2)
  })

  it('should pull all commits from another OVC', () => {
    const ovc1 = ObjectVersionControl.create()
    const ovc2 = ObjectVersionControl.create()
    const commitHash1 = ovc1.commit({ key: 'value' })
    ovc2.pullAllCommits(ovc1)
    const ovc2Commit1 = ovc2.getCommit(commitHash1)
    const ovc1Commit1 = ovc1.getCommit(commitHash1)
    expect(ovc2Commit1).toEqual(ovc1Commit1)
    const snapshot1 = ovc1.getSnapshot(ovc2Commit1.snapshotHash)
    const snapshot2 = ovc2.getSnapshot(ovc2Commit1.snapshotHash)
    expect(snapshot1).toEqual(snapshot2)
  })

  it('should push some commits to another OVC', () => {
    const ovc1 = ObjectVersionControl.create()
    ovc1.commit({ key: 'value' })
    const [ovc2, syncState] = ovc1.fullClone()
    const commitHash2 = ovc1.commit({ key: 'value', newKey: 'newValue' })
    const nextSyncState = ovc1.push(ovc2, syncState)
    const ovc2Commit2 = ovc2.getCommit(commitHash2)
    const ovc1Commit2 = ovc1.getCommit(commitHash2)
    expect(ovc2Commit2).toEqual(ovc1Commit2)
    expect(ovc2.getHead()).toEqual(ovc1Commit2)
    expect(ovc2.getCurrentData()).toEqual({ key: 'value', newKey: 'newValue' })
    expect(nextSyncState).toEqual({
      local: commitHash2,
      remote: commitHash2,
    })
  })

  it('should pull some commits from another OVC', () => {
    const ovc1 = ObjectVersionControl.create()
    ovc1.commit({ key: 'value' })
    const [ovc2, syncState] = ovc1.fullClone()
    const commitHash2 = ovc1.commit({ key: 'value', newKey: 'newValue' })
    const nextSyncState = ovc2.pull(ovc1, syncState)
    const ovc2Commit2 = ovc2.getCommit(commitHash2)
    const ovc1Commit2 = ovc1.getCommit(commitHash2)
    expect(ovc2Commit2).toEqual(ovc1Commit2)
    expect(ovc2.getHead()).toEqual(ovc1Commit2)
    expect(ovc2.getCurrentData()).toEqual({ key: 'value', newKey: 'newValue' })
    expect(nextSyncState).toEqual({
      local: commitHash2,
      remote: commitHash2,
    })
  })

  it('should reject push when the remote head diverged after the last sync', () => {
    const ovc1 = ObjectVersionControl.create()
    ovc1.commit({ key: 'base' })
    const [ovc2, syncState] = ovc1.fullClone()

    ovc1.commit({ key: 'local change' })
    ovc2.commit({ key: 'remote change' })

    expect(() => ovc1.push(ovc2, syncState)).toThrow(
      /Cannot push: remote HEAD changed since last sync/
    )
    expect(ovc2.getCurrentData()).toEqual({ key: 'remote change' })
  })

  it('should reject pull when the local head diverged after the last sync', () => {
    const ovc1 = ObjectVersionControl.create()
    ovc1.commit({ key: 'base' })
    const [ovc2, syncState] = ovc1.fullClone()

    ovc1.commit({ key: 'remote change' })
    ovc2.commit({ key: 'local change' })

    expect(() => ovc2.pull(ovc1, syncState)).toThrow(
      /Cannot pull: local HEAD changed since last sync/
    )
    expect(ovc2.getCurrentData()).toEqual({ key: 'local change' })
  })

  describe('empty repository boundaries', () => {
    it('should throw when reading the current data before any commit', () => {
      const ovc = ObjectVersionControl.create()
      expect(ovc.getHead()).toBeNull()
      expect(() => ovc.getCurrentData()).toThrow('No head commit')
    })

    it('should return empty sync items for an empty repository', () => {
      const ovc = ObjectVersionControl.create()
      expect(ovc.getShallowSyncItems()).toEqual({ commits: [], snapshots: [] })
      expect(ovc.getAfterKnownHeadSyncItems(null)).toEqual({
        commits: [],
        snapshots: [],
      })
      expect(ovc.getAfterKnownHeadSyncItems('unknown-head')).toEqual({
        commits: [],
        snapshots: [],
      })
    })

    it('should fully clone an empty repository without a head', () => {
      const ovc = ObjectVersionControl.create<{ key: string }>()
      const [clone, syncHead] = ovc.fullClone()
      expect(syncHead).toEqual({ local: null, remote: null })
      expect(clone.getHead()).toBeNull()
      expect(() => clone.getCurrentData()).toThrow('No head commit')
    })

    it('should shallow clone an empty repository without a head', () => {
      const ovc = ObjectVersionControl.create<{ key: string }>()
      const [clone, syncHead] = ovc.shallowClone()
      expect(syncHead).toEqual({ local: null, remote: null })
      expect(clone.getHead()).toBeNull()
    })

    it('should shallow clone only the head commit of a non-empty repository', () => {
      const ovc = ObjectVersionControl.create<{ key: string }>()
      ovc.commit({ key: 'first' })
      const headHash = ovc.commit({ key: 'second' })
      const [clone, syncHead] = ovc.shallowClone()
      expect(syncHead).toEqual({ local: headHash, remote: headHash })
      expect(clone.getCurrentData()).toEqual({ key: 'second' })
    })

    it('should push from an empty repository without moving the remote head', () => {
      const local = ObjectVersionControl.create<{ key: string }>()
      const [remote, syncHead] = local.fullClone()
      const remoteHash = remote.commit({ key: 'remote' })

      // pushAllCommits from an empty local keeps the remote head untouched
      expect(local.pushAllCommits(remote)).toEqual({
        local: null,
        remote: remoteHash,
      })
      expect(remote.getCurrentData()).toEqual({ key: 'remote' })

      // push() rejects because the remote head moved since the last sync
      expect(() => local.push(remote, syncHead)).toThrow(
        /Cannot push: remote HEAD changed since last sync/
      )
    })

    it('should push between two empty repositories', () => {
      const local = ObjectVersionControl.create<{ key: string }>()
      const [remote, syncHead] = local.fullClone()
      expect(local.push(remote, syncHead)).toEqual({
        local: null,
        remote: null,
      })
      expect(remote.getHead()).toBeNull()
    })

    it('should pull from an empty repository without moving the local head', () => {
      const remote = ObjectVersionControl.create<{ key: string }>()
      const [local, syncHead] = remote.fullClone()
      const localHash = local.commit({ key: 'local' })

      // pullAllCommits from an empty remote keeps the local head untouched
      expect(local.pullAllCommits(remote)).toEqual({
        local: localHash,
        remote: null,
      })
      expect(local.getCurrentData()).toEqual({ key: 'local' })

      // pull() rejects because the local head moved since the last sync
      expect(() => local.pull(remote, syncHead)).toThrow(
        /Cannot pull: local HEAD changed since last sync/
      )
    })

    it('should pull between two empty repositories', () => {
      const remote = ObjectVersionControl.create<{ key: string }>()
      const [local, syncHead] = remote.fullClone()
      expect(local.pull(remote, syncHead)).toEqual({
        local: null,
        remote: null,
      })
      expect(local.getHead()).toBeNull()
    })

    it('should sync an empty clone with later commits from the origin', () => {
      const origin = ObjectVersionControl.create<{ key: string }>()
      const [clone, syncHead] = origin.fullClone()
      const hash = origin.commit({ key: 'first' })
      expect(clone.pull(origin, syncHead)).toEqual({
        local: hash,
        remote: hash,
      })
      expect(clone.getCurrentData()).toEqual({ key: 'first' })
    })

    it('should push multiple commits to a remote that was cloned while empty', () => {
      const local = ObjectVersionControl.create<{ key: string }>()
      const [remote, syncHead] = local.fullClone()
      const first = local.commit({ key: 'first' })
      const other = local.commit({ key: 'other' })
      local.checkout(first)
      const hash = local.commit({ key: 'second' })
      expect(local.push(remote, syncHead)).toEqual({
        local: hash,
        remote: hash,
      })
      expect(remote.getCurrentData()).toEqual({ key: 'second' })
      expect(remote.getSnapshotDataByCommitHash(first)).toEqual({
        key: 'first',
      })
      expect(() => remote.getCommit(other)).toThrow('not found')
    })

    it('should sync only the available history of a shallow clone', () => {
      const origin = ObjectVersionControl.create<string>()
      const [remote, syncHead] = origin.fullClone()
      origin.commit('first')
      origin.commit('second')
      const [shallow] = origin.shallowClone()
      shallow.push(remote, syncHead)
      expect(remote.getCurrentData()).toBe('second')
    })
  })

  it('should throw an error when checking out a non-existent commit', () => {
    const ovc = ObjectVersionControl.create()
    expect(() => ovc.checkout('non-existent')).toThrow()
  })
})
