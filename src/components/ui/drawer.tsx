"use client";

import { Dialog, type DialogProps } from "./dialog";

export type DrawerProps = Omit<DialogProps, "kind">;

export function Drawer(props: DrawerProps) {
  return <Dialog {...props} kind="drawer" />;
}
