/* RACE DAY'S PAGE, OPENED FROM ANYWHERE (owner, 2026-12-17): the app's root (App.tsx) says how; a wave's race
   room asks "in the room or from home?" and "in the room" comes here. */
let door: (() => void) | null = null;
export const setRaceDayDoor = (f: () => void) => void (door = f);
export const openRaceDayPage = () => door?.();
