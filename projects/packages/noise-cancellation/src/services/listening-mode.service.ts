import { setTimeout as delay } from 'node:timers/promises';
import { type ControlCenter, getControlCenter } from '@alfredo/control-center';
import { runAppleScript } from '@alfredo/run-applescript';
import { RETRY_DELAY_MS, SOUND_MENU_IDENTIFIER, TOGGLE_ATTEMPTS } from '../config/constants';
import { ActiveMode, AlternateMode, NOISE_CANCELLATION, activeModeSchema } from '../models/alternate-mode.model';

/**
 * Listening Mode rows are ordered `[Off] Transparency [Adaptive] Noise Cancellation`,
 * so each mode is a position counted back from the last row. `mode_count` is 4 only on
 * devices that expose an explicit `Off` row - otherwise `Off` resolves to 0, meaning absent.
 */
const ALTERNATE_ROW_EXPRESSIONS: Record<AlternateMode, string> = {
  [AlternateMode.ADAPTIVE]: 'mode_count - 1',
  [AlternateMode.TRANSPARENCY]: 'mode_count - 2',
  [AlternateMode.OFF]: 'mode_count - 3',
};

export function buildToggleScript(alternateMode: AlternateMode, controlCenter: ControlCenter): string {
  return `
${controlCenter.handlers}

-- Control Center exposes no title or description for these rows, so structure is the
-- only stable anchor: sub-section headings of the expanded output device carry its
-- AXIdentifier, and Listening Mode is the first such section holding 3-4 checkboxes.
-- Adaptive puts a slider between its row and the next one, so a section ends only at a heading.
on listeningModeRows(sa)
    tell application "System Events"
        set section_rows to {}
        set in_device_section to false
        repeat with i from 1 to (count of UI elements of sa)
            set row_role to role of UI element i of sa
            if row_role is "AXHeading" then
                if (count of section_rows) is in {3, 4} then return section_rows
                set section_rows to {}
                set in_device_section to false
                try
                    set in_device_section to (value of attribute "AXIdentifier" of UI element i of sa) starts with "sound-device-"
                end try
            else if in_device_section and row_role is "AXCheckBox" then
                set end of section_rows to i
            end if
        end repeat
        if (count of section_rows) is in {3, 4} then return section_rows
    end tell
    return {}
end listeningModeRows

tell application "System Events"
    tell application process "ControlCenter"
        -- a menu left over from a previous run may still be closing, and clicking the
        -- menu bar item while it lingers reopens it instead of opening it fresh
        repeat 10 times
            if (count of windows) is 0 then exit repeat
            delay 0.1
        end repeat
        my closePanel("${SOUND_MENU_IDENTIFIER}")

        if not (my pressMenuBarItem("${SOUND_MENU_IDENTIFIER}")) then error "Sound is missing from the menu bar - add it in System Settings, under Menu Bar"
        set menu_open to false
        repeat 25 times
            if (count of windows) > 0 then
                set menu_open to true
                exit repeat
            end if
            delay 0.1
        end repeat
        if not menu_open then error "could not open the Sound menu"

        -- the window appears before its rows finish rendering, so wait for a stable count
        set prev_count to -1
        repeat 30 times
            set cur_count to 0
            try
                set cur_count to count of UI elements of scroll area 1 of group 1 of window 1
            end try
            if cur_count > 0 and cur_count is prev_count then exit repeat
            set prev_count to cur_count
            delay 0.1
        end repeat

        set err_text to ""
        set active_mode to ""
        try
            set sa to a reference to scroll area 1 of group 1 of window 1
            set mode_rows to my listeningModeRows(sa)
            set mode_count to count of mode_rows
            if mode_count is 0 then error "no Listening Mode section found - make sure your headphones are the selected output device"

            set alt_position to ${ALTERNATE_ROW_EXPRESSIONS[alternateMode]}
            if alt_position < 1 then error "the ${alternateMode} mode is not available on this device"

            -- keyed off Noise Cancellation itself, so the toggle is symmetric from any starting mode
            if (value of UI element (item mode_count of mode_rows) of sa) is 1 then
                set target_position to alt_position
                set active_mode to "${alternateMode}"
            else
                set target_position to mode_count
                set active_mode to "${NOISE_CANCELLATION}"
            end if

            click UI element (item target_position of mode_rows) of sa

            -- the Adaptive slider comes and goes with the mode and shifts the rows, so find them again
            set mode_applied to false
            repeat 20 times
                delay 0.1
                try
                    set mode_rows to my listeningModeRows(sa)
                    if (value of UI element (item target_position of mode_rows) of sa) is 1 then
                        set mode_applied to true
                        exit repeat
                    end if
                end try
            end repeat
            if not mode_applied then error "clicking the listening mode row had no effect"
        on error errMsg
            set err_text to errMsg
        end try

        my closePanel("${SOUND_MENU_IDENTIFIER}")
        if err_text is not "" then error err_text

        return active_mode
    end tell
end tell
`.trim();
}

export async function toggleListeningMode(alternateMode: AlternateMode): Promise<ActiveMode> {
  const script = buildToggleScript(alternateMode, await getControlCenter());
  let lastError: unknown;

  for (let attempt = 1; attempt <= TOGGLE_ATTEMPTS; attempt++) {
    try {
      return activeModeSchema.parse(await runAppleScript(script));
    } catch (error) {
      lastError = error;

      if (attempt < TOGGLE_ATTEMPTS) {
        await delay(RETRY_DELAY_MS);
      }
    }
  }

  throw lastError;
}
