import { useEffect, useRef } from 'react';

interface ModalEntry {
  id: number;
  lockScroll: boolean;
  onClose: () => void;
}

export interface ModalStackController {
  push: (onClose: () => void, lockScroll: boolean) => number;
  remove: (id: number) => void;
  updateHandler: (id: number, onClose: () => void) => void;
  handleEscape: () => boolean;
  getLockedCount: () => number;
  getDepth: () => number;
}

/**
 * Pure LIFO modal stack with ref-counted scroll locking.
 */
export function createModalStack(
  onLockChange?: (shouldLock: boolean) => void
): ModalStackController {
  let nextId = 1;
  let stack: ModalEntry[] = [];
  let lockedCount = 0;

  const notifyLock = () => {
    onLockChange?.(lockedCount > 0);
  };

  return {
    push(onClose, lockScroll) {
      const id = nextId++;
      stack.push({ id, lockScroll, onClose });
      if (lockScroll) {
        lockedCount += 1;
        if (lockedCount === 1) notifyLock();
      }
      return id;
    },
    remove(id) {
      const idx = stack.findIndex((entry) => entry.id === id);
      if (idx === -1) return;
      const [removed] = stack.splice(idx, 1);
      if (removed.lockScroll) {
        lockedCount = Math.max(0, lockedCount - 1);
        if (lockedCount === 0) notifyLock();
      }
    },
    updateHandler(id, onClose) {
      const entry = stack.find((item) => item.id === id);
      if (entry) entry.onClose = onClose;
    },
    handleEscape() {
      const top = stack[stack.length - 1];
      if (!top) return false;
      top.onClose();
      return true;
    },
    getLockedCount() {
      return lockedCount;
    },
    getDepth() {
      return stack.length;
    },
  };
}

let savedBodyOverflow: string | null = null;
let keydownBound = false;

const sharedModalStack = createModalStack((shouldLock) => {
  if (typeof document === 'undefined') return;
  if (shouldLock) {
    if (savedBodyOverflow === null) {
      savedBodyOverflow = document.body.style.overflow;
    }
    document.body.style.overflow = 'hidden';
  } else {
    document.body.style.overflow = savedBodyOverflow ?? '';
    savedBodyOverflow = null;
  }
});

function onGlobalKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  if (sharedModalStack.handleEscape()) {
    event.stopPropagation();
  }
}

function ensureGlobalKeyListener() {
  if (typeof window === 'undefined' || keydownBound) return;
  window.addEventListener('keydown', onGlobalKeyDown);
  keydownBound = true;
}

function maybeDetachGlobalKeyListener() {
  if (typeof window === 'undefined' || !keydownBound) return;
  if (sharedModalStack.getDepth() === 0) {
    window.removeEventListener('keydown', onGlobalKeyDown);
    keydownBound = false;
  }
}

export interface UseModalBehaviorOptions {
  lockScroll?: boolean;
}

export function useModalBehavior(
  isOpen: boolean,
  onClose: () => void,
  options: UseModalBehaviorOptions = {}
) {
  const { lockScroll = true } = options;
  const onCloseRef = useRef(onClose);
  const entryIdRef = useRef<number | null>(null);

  onCloseRef.current = onClose;

  useEffect(() => {
    if (entryIdRef.current !== null) {
      sharedModalStack.updateHandler(entryIdRef.current, () => onCloseRef.current());
    }
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    ensureGlobalKeyListener();
    const id = sharedModalStack.push(() => onCloseRef.current(), lockScroll);
    entryIdRef.current = id;
    return () => {
      sharedModalStack.remove(id);
      if (entryIdRef.current === id) entryIdRef.current = null;
      maybeDetachGlobalKeyListener();
    };
  }, [isOpen, lockScroll]);
}
