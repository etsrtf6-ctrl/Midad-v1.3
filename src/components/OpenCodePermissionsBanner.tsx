import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  ShieldAlert,
  Check,
  CheckCheck,
  X,
  Terminal,
  Laptop,
  FolderOpen,
  RotateCcw,
} from 'lucide-react';
import {
  OpenCodePermissionItem,
  listOpenCodePermissions,
  replyOpenCodePermission,
} from '../services/aiService';
import {
  DeviceActionKind,
  UnifiedPermissionRequest,
  clearAllAlwaysPermissions,
  disconnectDeviceFolder,
  executeAuthorizedDeviceAction,
  getAlwaysPermissions,
  getConnectedDeviceFolder,
  getPendingDevicePermissions,
  grantAlwaysPermission,
  hasAlwaysPermission,
  pickDeviceFolderFromUserGesture,
  prepareGestureForDevicePermission,
  resolveDevicePermissionRequest,
  subscribeDeviceAccess,
} from '../services/deviceAccessService';

interface OpenCodePermissionsBannerProps {
  sessionId?: string;
  compact?: boolean;
  dark?: boolean;
  className?: string;
  externalPermissions?: OpenCodePermissionItem[];
  showDeviceStrip?: boolean;
  onReplied?: (requestId: string, reply: 'once' | 'always' | 'reject') => void;
}

const VALID_DEVICE_ACTIONS = new Set<string>([
  'device_pick_folder',
  'device_list_files',
  'device_read_file',
  'device_write_file',
  'device_edit_file',
  'device_search_files',
  'device_read_clipboard',
  'device_write_clipboard',
  'device_get_location',
  'device_get_info',
  'device_list_media',
]);

const FILE_DEVICE_ACTIONS = new Set<string>([
  'device_pick_folder',
  'device_list_files',
  'device_read_file',
  'device_write_file',
  'device_edit_file',
  'device_search_files',
]);

const PERMISSION_TITLES_AR: Record<string, string> = {
  read: 'قراءة ملف من المشروع',
  list: 'استعراض مجلد المشروع',
  grep: 'البحث داخل ملفات المشروع',
  write_to_file: 'كتابة أو إنشاء ملف في المشروع',
  replace_file_content: 'تعديل محتوى ملف في المشروع',
  bash: 'تنفيذ أمر على جهاز المستخدم / الطرفية',
  webfetch: 'جلب محتوى رابط خارجي',
  device_pick_folder: 'اختيار مجلد من جهاز المستخدم',
  device_list_files: 'استعراض ملفات مجلد على جهاز المستخدم',
  device_read_file: 'قراءة ملف من جهاز المستخدم',
  device_write_file: 'كتابة ملف على جهاز المستخدم',
  device_edit_file: 'تعديل ملف على جهاز المستخدم',
  device_search_files: 'البحث داخل ملفات جهاز المستخدم',
  device_read_clipboard: 'قراءة الحافظة من جهاز المستخدم',
  device_write_clipboard: 'الكتابة إلى حافظة جهاز المستخدم',
  device_get_location: 'الوصول للموقع الجغرافي للجهاز',
  device_get_info: 'قراءة مواصفات ومعلومات الجهاز',
  device_list_media: 'التحقق من أجهزة الصوت والكاميرا',
};

function normalizeOpenCodePermission(p: OpenCodePermissionItem): UnifiedPermissionRequest {
  const meta = p.metadata || {};
  const actionRaw = typeof meta.action === 'string' ? meta.action : p.permission;
  const action = VALID_DEVICE_ACTIONS.has(actionRaw) ? (actionRaw as DeviceActionKind) : undefined;
  const modelName = typeof meta.model === 'string' ? meta.model : undefined;
  const agentName = typeof meta.agent === 'string' ? meta.agent : undefined;

  return {
    id: p.id,
    source: 'opencode',
    sessionID: p.sessionID,
    providerName: agentName ? `OpenCode (@${agentName})` : 'OpenCode',
    modelName,
    permission: p.permission,
    title: PERMISSION_TITLES_AR[actionRaw] || PERMISSION_TITLES_AR[p.permission] || `إذن: ${p.permission}`,
    patterns: Array.isArray(p.patterns) ? p.patterns : [],
    action,
    metadata: meta,
    createdAt: p.createdAt,
    status: p.status,
  };
}

let sharedPermCache: OpenCodePermissionItem[] = [];
let sharedPermLastFetchAt = 0;
let sharedPermInFlight: Promise<OpenCodePermissionItem[]> | null = null;
let sharedPermSubscribers = 0;
let sharedPermEventSource: EventSource | null = null;
let sharedPermTimer: number | null = null;
const sharedPermListeners = new Set<(list: OpenCodePermissionItem[]) => void>();

export const OpenCodePermissionsBanner: React.FC<OpenCodePermissionsBannerProps> = ({
  sessionId,
  compact = false,
  dark = false,
  className = '',
  externalPermissions,
  showDeviceStrip = false,
  onReplied,
}) => {
  const [serverPermissions, setServerPermissions] = useState<OpenCodePermissionItem[]>([]);
  const [devicePermissions, setDevicePermissions] = useState<UnifiedPermissionRequest[]>(() =>
    getPendingDevicePermissions()
  );
  const [connectedFolder, setConnectedFolder] = useState(() => getConnectedDeviceFolder());
  const [alwaysList, setAlwaysList] = useState<string[]>(() => getAlwaysPermissions());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const autoProcessingIdsRef = useRef<Set<string>>(new Set());

  const syncDeviceState = useCallback(() => {
    setDevicePermissions(getPendingDevicePermissions());
    setConnectedFolder(getConnectedDeviceFolder());
    setAlwaysList(getAlwaysPermissions());
  }, []);

  const loadServerPermissions = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && now - sharedPermLastFetchAt < 15_000) {
      setServerPermissions(sharedPermCache);
      return;
    }
    if (!sharedPermInFlight) {
      sharedPermLastFetchAt = now;
      sharedPermInFlight = listOpenCodePermissions()
        .then((list) => {
          const pending = list.filter((p) => p.status === 'pending');
          sharedPermCache = pending;
          sharedPermListeners.forEach((fn) => fn(pending));
          return pending;
        })
        .catch(() => sharedPermCache)
        .finally(() => {
          sharedPermInFlight = null;
        });
    }
    const list = await sharedPermInFlight;
    setServerPermissions(list);
  }, []);

  useEffect(() => {
    syncDeviceState();
    return subscribeDeviceAccess(syncDeviceState);
  }, [syncDeviceState]);

  useEffect(() => {
    const listener = (next: OpenCodePermissionItem[]) => setServerPermissions(next);
    sharedPermListeners.add(listener);
    sharedPermSubscribers += 1;

    if (Date.now() - sharedPermLastFetchAt >= 15_000) {
      void loadServerPermissions();
    } else {
      setServerPermissions(sharedPermCache);
    }

    if (!sharedPermEventSource && typeof EventSource !== 'undefined') {
      try {
        sharedPermEventSource = new EventSource('/api/opencode/events', { withCredentials: true });
        sharedPermEventSource.onmessage = (msg) => {
          try {
            const ev = JSON.parse(msg.data);
            if (ev.type === 'permission.asked' && ev.properties?.permission) {
              const p = ev.properties.permission as OpenCodePermissionItem;
              if (p.status === 'pending') {
                sharedPermCache = sharedPermCache.some((x) => x.id === p.id)
                  ? sharedPermCache
                  : [p, ...sharedPermCache];
                sharedPermListeners.forEach((fn) => fn(sharedPermCache));
              }
            } else if (ev.type === 'permission.replied' && ev.properties?.requestID) {
              const rid = String(ev.properties.requestID);
              sharedPermCache = sharedPermCache.filter((x) => x.id !== rid);
              sharedPermListeners.forEach((fn) => fn(sharedPermCache));
            }
          } catch {
            // ignore
          }
        };
        sharedPermEventSource.onerror = () => {
          // Close on persistent error to avoid reconnect storms against proxy rate limits
          if (sharedPermEventSource) {
            sharedPermEventSource.close();
            sharedPermEventSource = null;
          }
        };
      } catch {
        // ignore SSE setup failure
      }
    }

    if (!sharedPermTimer) {
      sharedPermTimer = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void loadServerPermissions(true);
        }
      }, 60_000);
    }

    return () => {
      sharedPermListeners.delete(listener);
      sharedPermSubscribers = Math.max(0, sharedPermSubscribers - 1);
      if (sharedPermSubscribers === 0) {
        if (sharedPermEventSource) {
          sharedPermEventSource.close();
          sharedPermEventSource = null;
        }
        if (sharedPermTimer) {
          window.clearInterval(sharedPermTimer);
          sharedPermTimer = null;
        }
      }
    };
  }, [loadServerPermissions]);

  const mergedPermissions = useMemo(() => {
    const map = new Map<string, UnifiedPermissionRequest>();

    for (const dp of devicePermissions) {
      if (dp.status === 'pending') {
        map.set(dp.id, dp);
      }
    }

    for (const sp of serverPermissions) {
      if (sp.status === 'pending') {
        map.set(sp.id, normalizeOpenCodePermission(sp));
      }
    }

    if (Array.isArray(externalPermissions)) {
      for (const ep of externalPermissions) {
        if (ep?.id && ep.status === 'pending' && !map.has(ep.id)) {
          map.set(ep.id, normalizeOpenCodePermission(ep));
        }
      }
    }

    const arr = Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
    return sessionId ? arr.filter((p) => !p.sessionID || p.sessionID === sessionId) : arr;
  }, [devicePermissions, serverPermissions, externalPermissions, sessionId]);

  // Auto-execute OpenCode browser device bridge requests ONLY when user already granted "always"
  // and (for file actions) already linked a device folder in this session.
  useEffect(() => {
    for (const perm of mergedPermissions) {
      if (
        perm.source === 'opencode' &&
        perm.metadata?.isDeviceBridge &&
        perm.action &&
        !autoProcessingIdsRef.current.has(perm.id)
      ) {
        const needsFolder = FILE_DEVICE_ACTIONS.has(perm.action) && !connectedFolder.connected;
        if (!needsFolder && hasAlwaysPermission(perm.action)) {
          autoProcessingIdsRef.current.add(perm.id);
          void (async () => {
            try {
              const devRes = await executeAuthorizedDeviceAction(perm.action!, perm.metadata?.args || {});
              await replyOpenCodePermission(perm.id, 'always', devRes);
              setServerPermissions((prev) => prev.filter((x) => x.id !== perm.id));
              onReplied?.(perm.id, 'always');
            } catch {
              autoProcessingIdsRef.current.delete(perm.id);
            }
          })();
        }
      }
    }
  }, [mergedPermissions, connectedFolder.connected, onReplied]);

  const handleDecision = async (perm: UnifiedPermissionRequest, reply: 'once' | 'always' | 'reject') => {
    setErrorMsg(null);
    setBusyId(perm.id);
    try {
      // Trigger browser directory picker immediately while inside user click gesture
      if (reply !== 'reject' && perm.action) {
        const prep = await prepareGestureForDevicePermission(perm.action, reply);
        if (!prep.ok && FILE_DEVICE_ACTIONS.has(perm.action)) {
          setErrorMsg(prep.error || 'يرجى تحديد مجلد من جهازك لإتمام السماح.');
          setBusyId(null);
          return;
        }
      }

      if (perm.source === 'device') {
        resolveDevicePermissionRequest(perm.id, reply);
        onReplied?.(perm.id, reply);
        return;
      }

      // OpenCode server permission (standard workspace tool OR browser device bridge)
      let deviceResult: any = undefined;
      if (perm.metadata?.isDeviceBridge && perm.action) {
        if (reply === 'reject') {
          deviceResult = {
            ok: false,
            denied: true,
            action: perm.action,
            output: 'رفض المستخدم منح الإذن بالوصول إلى جهازه (reject).',
          };
        } else {
          if (reply === 'always') {
            grantAlwaysPermission(perm.action);
          }
          deviceResult = await executeAuthorizedDeviceAction(perm.action, perm.metadata?.args || {});
        }
      }

      await replyOpenCodePermission(perm.id, reply, deviceResult);
      setServerPermissions((prev) => prev.filter((p) => p.id !== perm.id));
      onReplied?.(perm.id, reply);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر إرسال قرار الإذن، حاول مجدداً.');
    } finally {
      setBusyId(null);
    }
  };

  const hasIdleStrip = showDeviceStrip && (connectedFolder.connected || alwaysList.length > 0);
  if (mergedPermissions.length === 0 && !hasIdleStrip) return null;

  return (
    <div dir="rtl" className={`space-y-1.5 ${className}`}>
      {mergedPermissions.length > 0 && (
        <div
          className={`rounded-2xl border transition-all ${
            dark
              ? 'border-[#e6c687]/35 bg-[#0d1715]/95 text-[#f3efe6] shadow-xl backdrop-blur-md'
              : 'border-[#b68a38]/35 bg-[#fbfaf6]/98 text-[#111c19] shadow-md backdrop-blur-md'
          } ${compact ? 'p-2.5' : 'p-3.5'}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 text-xs font-bold">
              <ShieldAlert className={`w-4 h-4 shrink-0 ${dark ? 'text-[#e6c687]' : 'text-[#8a6523]'}`} />
              <span>طلب إذن للوصول والتنفيذ على الجهاز</span>
              <span className="tabular-nums opacity-80">({mergedPermissions.length})</span>
            </div>
            <span className={`text-[11px] ${dark ? 'text-[#9fb1ab]' : 'text-[#526860]'}`}>
              لن يتم الوصول لأي ملف أو ميزة في جهازك إلا بعد موافقتك
            </span>
          </div>

          {errorMsg && (
            <div className="mb-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-rose-600/15 border border-rose-500/40 text-rose-700 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar">
            {mergedPermissions.map((perm) => {
              const isBusy = busyId === perm.id;
              const isDeviceOp = perm.source === 'device' || Boolean(perm.metadata?.isDeviceBridge);
              return (
                <div
                  key={perm.id}
                  className={`rounded-xl border p-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 ${
                    dark
                      ? 'border-white/[0.08] bg-[#101a18]'
                      : 'border-emerald-900/12 bg-white'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap text-xs">
                      {isDeviceOp ? (
                        <Laptop className={`w-3.5 h-3.5 shrink-0 ${dark ? 'text-[#2bd496]' : 'text-[#0d8a60]'}`} />
                      ) : (
                        <Terminal className={`w-3.5 h-3.5 shrink-0 ${dark ? 'text-[#e6c687]' : 'text-[#8a6523]'}`} />
                      )}
                      <span className="font-bold">{perm.title}</span>
                      <span className={`text-[11px] ${dark ? 'text-[#8ea09b]' : 'text-[#526860]'}`}>
                        · {perm.providerName || 'نور - مساعدك الإسلامي'}
                        {perm.modelName ? ` (${perm.modelName})` : ''}
                      </span>
                    </div>

                    {Array.isArray(perm.patterns) && perm.patterns.length > 0 && (
                      <div
                        dir="auto"
                        className={`text-[11px] font-mono break-all px-2 py-1 rounded-lg ${
                          dark ? 'bg-[#08100f] text-[#f0d69c] border border-white/[0.06]' : 'bg-[#f4f1e8] text-[#111c19] border border-emerald-900/10'
                        }`}
                      >
                        {perm.patterns.join(' · ')}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDecision(perm, 'once')}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#0d8a60] hover:bg-[#0a6d4c] text-white dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] dark:text-[#052016] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>سماح</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDecision(perm, 'always')}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#8a6523] hover:bg-[#73541c] text-white dark:bg-[#e6c687] dark:hover:bg-[#f0d69c] dark:text-[#08100f] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>دائماً</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDecision(perm, 'reject')}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <X className="w-3.5 h-3.5 shrink-0" />
                      <span>رفض</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {hasIdleStrip && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl border text-[11px] ${
            dark
              ? 'border-[#2bd496]/25 bg-[#0d1715]/90 text-[#f3efe6]'
              : 'border-emerald-900/15 bg-[#fbfaf6] text-[#111c19]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <Laptop className="w-3.5 h-3.5 text-[#0d8a60] dark:text-[#2bd496] shrink-0" />
            {connectedFolder.connected ? (
              <span className="truncate font-medium">
                مجلد الجهاز المرتبط: <strong className="font-mono">{connectedFolder.name}</strong>
              </span>
            ) : (
              <span className="opacity-85">أذونات الجهاز الدائمة مفعّلة</span>
            )}
            {alwaysList.length > 0 && (
              <span className="opacity-75 tabular-nums">· أذونات دائمة: {alwaysList.length}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void pickDeviceFolderFromUserGesture('readwrite')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/12 hover:bg-emerald-500/20 text-[#0c7f57] dark:bg-[#2bd496]/15 dark:hover:bg-[#2bd496]/25 dark:text-[#34f5a8] font-bold whitespace-nowrap shrink-0"
            >
              <FolderOpen className="w-3 h-3" />
              <span>{connectedFolder.connected ? 'تغيير المجلد' : 'ربط مجلد'}</span>
            </button>
            {connectedFolder.connected && (
              <button
                type="button"
                onClick={disconnectDeviceFolder}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-900/8 hover:bg-emerald-900/15 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] font-bold whitespace-nowrap shrink-0"
              >
                <span>فصل</span>
              </button>
            )}
            {alwaysList.length > 0 && (
              <button
                type="button"
                onClick={clearAllAlwaysPermissions}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>إلغاء الدائمة</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
