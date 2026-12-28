import { useEffect } from 'react';
import { Arrangement } from './components/Arrangement';
import { BottomDock } from './components/BottomDock';
import { LeftSidebar } from './components/LeftSidebar';
import { Modals } from './components/Modals';
import { Toast } from './components/Toast';
import { TopBar } from './components/TopBar';
import { engine } from './audio/engine';
import { beginAdjustment, endAdjustment, useStudio } from './store/useStudio';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}

export default function App() {
  const sidebarOpen = useStudio((state) => state.sidebarOpen);
  const setSidebarOpen = useStudio((state) => state.setSidebarOpen);
  const isPlaying = useStudio((state) => state.isPlaying);
  const isRecording = useStudio((state) => state.isRecording);

  useEffect(() => {
    void useStudio.getState().init();
    const down = (e: PointerEvent) => {
      if (e.target instanceof Element && e.target.closest('input[type=range], .knob, .v-fader')) beginAdjustment(e.pointerId);
    };
    const up = (e: PointerEvent) => endAdjustment(e.pointerId);
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
    };
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!useStudio.getState().dirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    let frame = 0;
    const updatePlayhead = () => {
      if (!useStudio.getState().isPlaying) return;
      const state = useStudio.getState();
      const elapsed = state.isRecording ? engine.getRecordingElapsed() : null;
      if (elapsed !== null && state.recordingStartPosition !== null) {
        useStudio.setState({ playhead: state.recordingStartPosition + elapsed });
      } else if (engine.isPlaying()) {
        useStudio.setState({ playhead: engine.getPosition(true) });
      }
      frame = requestAnimationFrame(updatePlayhead);
    };
    frame = requestAnimationFrame(updatePlayhead);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, isRecording]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const state = useStudio.getState();
      const modifier = event.ctrlKey || event.metaKey;

      if (event.key === 'Escape') {
        if (state.modal) {
          state.setModal(null);
        } else if (state.sidebarOpen) {
          state.setSidebarOpen(false);
        } else if (state.selectedNoteId) {
          state.setSelectedNoteId(null);
        } else if (state.selectedClipId) {
          state.selectClip(null);
        }
        return;
      }

      if (modifier && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (isTypingTarget(event.target) && event.target instanceof HTMLElement) {
          event.target.blur();
        }
        void useStudio.getState().saveCurrentProject();
        return;
      }
      if (isTypingTarget(event.target) || state.modal) {
        return;
      }

      if (modifier && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          state.redo();
        } else {
          state.undo();
        }
        return;
      }
      if (modifier && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        state.redo();
        return;
      }
      if (modifier) {
        return;
      }

      if (event.code === 'Space') {
        event.preventDefault();
        if (state.isPlaying) {
          state.pause();
        } else {
          void state.play();
        }
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        state.stop();
        return;
      }
      if (event.key.toLowerCase() === 'r') {
        event.preventDefault();
        void state.toggleRecord();
        return;
      }
      if (event.key.toLowerCase() === 'l') {
        event.preventDefault();
        state.toggleLoop();
        return;
      }
      if (event.key.toLowerCase() === 'm') {
        event.preventDefault();
        state.toggleMetronome();
        return;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (state.bottomTab === 'piano' && state.selectedNoteId && state.selectedClipId) {
          event.preventDefault();
          state.removeNote(state.selectedClipId, state.selectedNoteId);
        } else if (state.selectedClipId && (state.bottomTab === 'tracks' || window.matchMedia('(min-width: 961px)').matches)) {
          event.preventDefault();
          state.deleteClip(state.selectedClipId);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className={`app-shell ${sidebarOpen ? 'is-sidebar-open' : ''}`}>
      <TopBar />
      <div
        className="sidebar-backdrop"
        onClick={() => setSidebarOpen(false)}
        onPointerDown={() => setSidebarOpen(false)}
        aria-hidden="true"
      />
      <div className="workspace">
        <LeftSidebar />
        <main className="main-workspace">
          <Arrangement />
          <BottomDock />
        </main>
      </div>
      <Modals />
      <Toast />
    </div>
  );
}
