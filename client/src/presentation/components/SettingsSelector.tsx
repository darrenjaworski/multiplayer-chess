import styled from "@emotion/styled";
import { FaChessBoard, FaVolumeMute, FaVolumeUp } from "react-icons/fa";
import { MdNightlight } from "react-icons/md";
import { WiDaySunny } from "react-icons/wi";
import { useAppDispatch, useAppSelector } from "../../state-management/hooks";
import {
  getShouldPlaySounds,
  playSounds,
} from "../../state-management/slices/settings";
import {
  getDarkBoardKey,
  getLightBoardKey,
  getThemeMode,
  updateBoardTheme,
  updateTheme,
} from "../../state-management/slices/theme";
import { Button } from "../atoms/Button";
import { darkBoardKeys, lightBoardKeys } from "../theme/theme";

const IconSelectorButton = styled(Button)`
  border-radius: 50%;
  padding: 4px 6px;
  > * {
    top: 0.1rem;
    position: relative;
  }
`;

const FixedActionButtons = styled.div`
  position: fixed;
  z-index: 0;
  bottom: 1rem;
  right: 1rem;
  display: flex;
  flex-direction: row;
  column-gap: 0.5rem;
`;

type OptionsSelectorProps = {
  /** Sound and board-theme buttons only make sense next to a board. */
  showGameControls?: boolean;
};

export const OptionsSelector = ({
  showGameControls = true,
}: OptionsSelectorProps) => {
  const currentMode = useAppSelector(getThemeMode);
  const currentDarkBoard = useAppSelector(getDarkBoardKey);
  const currentLightBoard = useAppSelector(getLightBoardKey);
  const shouldPlaySounds = useAppSelector(getShouldPlaySounds);

  const dispatch = useAppDispatch();

  const toggleTheme = () => {
    return currentMode === "dark"
      ? dispatch(updateTheme("light"))
      : dispatch(updateTheme("dark"));
  };

  const nextDarkBoardTheme = findNext(darkBoardKeys, currentDarkBoard);
  const nextLightBoardTheme = findNext(lightBoardKeys, currentLightBoard);

  const toggleBoardTheme = () => {
    return currentMode === "dark"
      ? dispatch(updateBoardTheme(nextDarkBoardTheme))
      : dispatch(updateBoardTheme(nextLightBoardTheme));
  };

  const toggleSoundEffects = () => {
    dispatch(playSounds(shouldPlaySounds ? false : true));
  };

  const soundLabel = `turn sound effects ${shouldPlaySounds ? "off" : "on"}`;
  const boardLabel = `switch to ${
    currentMode === "dark" ? nextDarkBoardTheme : nextLightBoardTheme
  } board theme`;
  const modeLabel = `switch to ${currentMode === "dark" ? "light" : "dark"} mode`;

  return (
    <FixedActionButtons>
      {showGameControls && (
        <>
          <IconSelectorButton
            onClick={toggleSoundEffects}
            aria-label={soundLabel}
            title={soundLabel}
          >
            {shouldPlaySounds ? (
              <FaVolumeUp aria-hidden />
            ) : (
              <FaVolumeMute aria-hidden />
            )}
          </IconSelectorButton>
          <IconSelectorButton
            onClick={toggleBoardTheme}
            aria-label={boardLabel}
            title={boardLabel}
          >
            <FaChessBoard aria-hidden />
          </IconSelectorButton>
        </>
      )}
      <IconSelectorButton
        onClick={toggleTheme}
        aria-label={modeLabel}
        title={modeLabel}
        data-testid="theme-selector"
      >
        {currentMode === "dark" ? (
          <WiDaySunny aria-hidden />
        ) : (
          <MdNightlight aria-hidden />
        )}
      </IconSelectorButton>
    </FixedActionButtons>
  );
};

/** The item after `item` in `array`, wrapping around to the first. */
function findNext<T>(array: readonly T[], item: T): T {
  const currentIndex = array.indexOf(item);
  return array[(currentIndex + 1) % array.length];
}
