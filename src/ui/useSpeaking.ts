import { useEffect, useState } from 'react';

/** For the `role="status"` of a new screen: one that has its text from the start is not read out. */
export function useSpeaking(): boolean {
  const [isSpeaking, setIsSpeaking] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSpeaking(true), 100);
    return () => clearTimeout(timer);
  }, []);
  return isSpeaking;
}
