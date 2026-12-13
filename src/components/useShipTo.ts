"use client";

import { useEffect, useState } from "react";

const KEY = "iris-ship-country";

/** Shipping destination chosen by the visitor, remembered between the cart and the checkout. */
export function useShipTo(defaultCountry: string, allowed: string[]) {
  const [country, setCountryState] = useState(defaultCountry);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(KEY);
      if (saved && allowed.includes(saved)) setCountryState(saved);
    } catch {
      /* storage unavailable */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setCountry = (c: string) => {
    setCountryState(c);
    try {
      window.localStorage.setItem(KEY, c);
    } catch {
      /* storage unavailable */
    }
  };
  return [country, setCountry] as const;
}
