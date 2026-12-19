import { useState } from 'react';

let nextInstance = 0;

/** Test double for Module Federation remotes (only used by vitest via alias). */
export default function RemoteStub() {
  // A fresh value per mount lets tests assert that navigation remounts the app.
  const [instance] = useState(() => ++nextInstance);
  return <div data-testid="remote-stub" data-remote-instance={instance} />;
}
