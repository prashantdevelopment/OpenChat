import { useEffect, useState } from "react";
import { computeSafetyNumber } from "../crypto/safetyNumber.js";

// The safety number of two people's keys ("12345 67890 …"); null while it is
// calculated, or while a key is missing.
export const useSafetyNumber = (myPublicKey, theirPublicKey) => {
  const [result, setResult] = useState({ keys: null, number: null });
  const keys = `${myPublicKey}|${theirPublicKey}`;

  useEffect(() => {
    if (!myPublicKey || !theirPublicKey) return;
    let ignore = false;
    computeSafetyNumber(myPublicKey, theirPublicKey).then((number) => !ignore && setResult({ keys, number }));
    return () => {
      ignore = true;
    };
  }, [myPublicKey, theirPublicKey, keys]);

  return result.keys === keys ? result.number : null;
};
