import { useDispatch } from 'react-redux'
import { errorText } from '../api/client'
import { toast } from '../store'

/** Runs a mutation, shows a toast for the result, resolves to true if it worked. */
export function useAct() {
  const dispatch = useDispatch()
  return async (call, done) => {
    try { await call.unwrap(); if (done) dispatch(toast(done)); return true } catch (e) { dispatch(toast(errorText(e), 'bad')); return false }
  }
}
