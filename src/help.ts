// The help lines at the foot of the back display: what each control does on the screen showing, in the format every
// app shares. Line one names the presses, Start/Pause first, then OK, then the wheel; line two the holds and Back.
// Back's word says where it goes. tools/test_flow.ts checks that every line fits the back display.

/** Two lines of `CONTROL: ACTION` pairs, three spaces apart. */
export type Help = readonly [first: string, second: string];

/** The start screen: Start/Pause plays (the next job, a new night, or the night left partway), OK the list of jobs. */
export const TITLE_HELP: Help = ["START: PLAY   OK: JOBS   TURN: JOBS", "BACK: LEAVE"];
export const TITLE_CONTINUE_HELP: Help = ["START: CONTINUE   OK: JOBS", "TURN: JOBS   BACK: LEAVE"];
/** The list, on a job. */
export const LIST_HELP: Help = ["START: OPEN   OK: OPEN   TURN: PICK", "BACK: START SCREEN"];
/** The list, on "Start over": line one would be too wide with the wheel in it. */
export const START_OVER_HELP: Help = ["START: ERASE   OK: ERASE", "TURN: PICK   BACK: START SCREEN"];
/** "Erase all?": only Start/Pause says yes. */
export const ERASE_HELP: Help = ["START: YES", "BACK: NO"];
/** The first-launch tips, before the start screen: each control moves on one card; Back puts them away. */
export const TIPS_HELP: Help = ["START: NEXT   OK: NEXT   TURN: NEXT", "BACK: END TIPS"];
/** A vault's dial. */
export const PLAY_HELP: Help = ["START: CLUE   OK: SET   TURN: DIAL", "BACK: LIST"];
/** "Back again: leave": anything else stays in the vault. */
export const LEAVE_HELP: Help = ["START: STAY   OK: STAY   TURN: STAY", "BACK: LIST"];
/** The door open, before the last vault and after it: the wheel shows every star at once, then the hint. */
export const WON_HELP: Help = ["START: NEXT   OK: NEXT   TURN: STARS", "BACK: LIST"];
export const LAST_WON_HELP: Help = ["START: THE END   OK: THE END", "TURN: STARS   BACK: LIST"];
/** Locked out. */
export const LOST_HELP: Help = ["START: AGAIN   OK: AGAIN", "BACK: LIST"];
/** A night caught: it ends on the start screen. */
export const NIGHT_LOST_HELP: Help = ["START: DONE   OK: DONE", "BACK: START SCREEN"];
/** The end, after the last vault. */
export const FINALE_HELP: Help = ["START: LIST   OK: LIST", "BACK: LIST"];

export const ALL_HELP: readonly Help[] = [TITLE_HELP, TITLE_CONTINUE_HELP, LIST_HELP, START_OVER_HELP, ERASE_HELP, TIPS_HELP, PLAY_HELP, LEAVE_HELP, WON_HELP, LAST_WON_HELP, LOST_HELP, NIGHT_LOST_HELP, FINALE_HELP];
