/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LockScreen } from './components/LockScreen';
import { ErpProvider, useErp } from './context/ErpContext';

function AppRoot() {
  const { isLocked } = useErp();

  if (isLocked) {
    return <LockScreen />;
  }

  return <AppShell />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ErpProvider>
        <AppRoot />
      </ErpProvider>
    </ErrorBoundary>
  );
}
