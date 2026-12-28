interface ImportMetaEnv {
  /**
   * Where windows ask for each other when people play together: `http://localhost:4170/signals`.
   * Without it that is the public exchange of PeerJS. The browser tests have one of their own.
   */
  readonly VITE_EXCHANGE?: string;
}
