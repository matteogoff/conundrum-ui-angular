import { createStore, withProps } from '@ngneat/elf';
import { withActiveId, withEntities } from '@ngneat/elf-entities';
import { Message } from '../models/message';

export interface WorkspaceProps {
  /** Empty until `WorkspaceService` has opened this browser tab's workspace. */
  wsId: string;
  /** The saved setting the last message was started from. */
  lastSettingId: string | null;
}

/**
 * The messages open in this browser tab, in the order of their tabs. `MessagesRepository` changes them;
 * `WorkspaceService` loads and saves them.
 */
export const workspaceStore = createStore(
  { name: 'workspace' },
  withProps<WorkspaceProps>({ wsId: '', lastSettingId: null }),
  withEntities<Message>(),
  withActiveId(),
);
