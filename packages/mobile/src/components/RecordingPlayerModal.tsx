/**
 * Downloads recording via native FileSystem (desktop proxy parity), then plays locally.
 */
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { colors } from '../theme';
import {
  isAllowedRecordingUrl,
  normalizeRecordingUrl,
  prepareRecordingFile,
} from '../utils/recordingPlayback';
import { styles } from './RecordingPlayerModal.styles';

const SEEK_STEP_SEC = 10;

type Props = {
  visible: boolean;
  url: string | null;
  /** Already-downloaded local file (e.g. auth automation-bot recording). */
  localUri?: string | null;
  onClose: () => void;
};

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function LocalPlayer({ localUri, onClose }: { localUri: string; onClose: () => void }) {
  const player = useAudioPlayer({ uri: localUri });
  const status = useAudioPlayerStatus(player);
  const [autoStarted, setAutoStarted] = useState(false);
  const [trackWidth, setTrackWidth] = useState(0);

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
    return () => {
      try {
        player.pause();
      } catch {
        // ignore
      }
      try {
        // Free native decoder / buffers when the modal closes or remounts.
        player.remove();
      } catch {
        // ignore
      }
    };
  }, [player]);

  // Start playback as soon as the local file is loaded.
  useEffect(() => {
    if (autoStarted || !status.isLoaded || status.playing) return;
    setAutoStarted(true);
    try {
      player.play();
    } catch {
      // User can tap Play manually.
    }
  }, [autoStarted, player, status.isLoaded, status.playing]);

  const duration = status.duration > 0 ? status.duration : 0;
  const current = Math.max(0, status.currentTime || 0);
  const progress = duration > 0 ? Math.min(1, current / duration) : 0;

  const seekTo = (seconds: number) => {
    if (!status.isLoaded || duration <= 0) return;
    const next = Math.max(0, Math.min(duration, seconds));
    try {
      player.seekTo(next);
    } catch {
      // ignore
    }
  };

  const seekBy = (delta: number) => {
    seekTo(current + delta);
  };

  const toggle = () => {
    try {
      if (status.playing) player.pause();
      else player.play();
    } catch {
      // ignore
    }
  };

  const onTrackPress = (locationX: number) => {
    if (!trackWidth || duration <= 0) return;
    const ratio = Math.max(0, Math.min(1, locationX / trackWidth));
    seekTo(ratio * duration);
  };

  return (
    <>
      <Text style={styles.time}>
        {formatTime(current)} / {duration > 0 ? formatTime(duration) : '--:--'}
      </Text>
      <Text style={styles.hint}>
        {status.playing ? 'Playing' : status.isLoaded ? 'Tap Play to listen' : 'Loading audio…'}
      </Text>

      <Pressable
        style={styles.seekTrack}
        onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
        onPress={(e) => onTrackPress(e.nativeEvent.locationX)}
        accessibilityRole="adjustable"
        accessibilityLabel="Seek recording"
      >
        <View style={styles.seekRail} />
        <View style={[styles.seekFill, { width: `${progress * 100}%` }]} />
        <View style={[styles.seekThumb, { left: `${Math.max(0, Math.min(100, progress * 100))}%` }]} />
      </Pressable>

      <View style={styles.controls}>
        <TouchableOpacity
          style={[styles.seekBtn, (!status.isLoaded || duration <= 0) && styles.seekBtnDisabled]}
          disabled={!status.isLoaded || duration <= 0}
          onPress={() => seekBy(-SEEK_STEP_SEC)}
          accessibilityLabel={`Back ${SEEK_STEP_SEC} seconds`}
        >
          <Text style={styles.seekBtnText}>−{SEEK_STEP_SEC}s</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.playBtn} onPress={toggle}>
          <Text style={styles.playBtnText}>{status.playing ? 'Pause' : 'Play'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.seekBtn, (!status.isLoaded || duration <= 0) && styles.seekBtnDisabled]}
          disabled={!status.isLoaded || duration <= 0}
          onPress={() => seekBy(SEEK_STEP_SEC)}
          accessibilityLabel={`Forward ${SEEK_STEP_SEC} seconds`}
        >
          <Text style={styles.seekBtnText}>+{SEEK_STEP_SEC}s</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
          <Text style={styles.closeBtnText}>Close</Text>
        </TouchableOpacity>
      </View>
    </>
  );
}

export function RecordingPlayerModal({ visible, url, localUri: presetLocalUri, onClose }: Props) {
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!visible) {
      setLocalUri(null);
      setError('');
      setLoading(false);
      setElapsed(0);
      return;
    }

    if (presetLocalUri) {
      setLocalUri(presetLocalUri);
      setError('');
      setLoading(false);
      setElapsed(0);
      return;
    }

    if (!url) {
      setLocalUri(null);
      setError('');
      setLoading(false);
      setElapsed(0);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    setLocalUri(null);
    setElapsed(0);

    const tick = setInterval(() => setElapsed((n) => n + 1), 1000);

    void (async () => {
      try {
        const uri = await prepareRecordingFile(url);
        if (!cancelled) setLocalUri(uri);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Recording could not be reached.');
        }
      } finally {
        clearInterval(tick);
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      clearInterval(tick);
    };
  }, [visible, url, presetLocalUri]);

  const openExternal = () => {
    if (!url) return;
    const normalized = normalizeRecordingUrl(url);
    if (!isAllowedRecordingUrl(normalized)) {
      setError('Recording host is not approved for external opening.');
      return;
    }
    void Linking.openURL(normalized).catch(() => undefined);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Call Recording</Text>

          {loading ? (
            <>
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.hint}>Downloading recording… {elapsed}s</Text>
              </View>
              <TouchableOpacity style={styles.secondaryBtn} onPress={openExternal}>
                <Text style={styles.secondaryBtnText}>Open in browser instead</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <Text style={styles.closeBtnText}>Close</Text>
              </TouchableOpacity>
            </>
          ) : error ? (
            <>
              <Text style={styles.error}>{error}</Text>
              <View style={styles.actionsRow}>
                <TouchableOpacity style={styles.secondaryBtn} onPress={openExternal}>
                  <Text style={styles.secondaryBtnText}>Open in browser</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                  <Text style={styles.closeBtnText}>Close</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : localUri ? (
            <LocalPlayer key={localUri} localUri={localUri} onClose={onClose} />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

