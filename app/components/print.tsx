"use client";

export function PrintButton() {
  return <button type="button" className="button outline" onClick={() => window.print()}>送り状を印刷</button>;
}
