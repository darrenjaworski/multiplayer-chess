import { useSyncExternalStore } from "react";
import { Provider } from "react-redux";
import { matchPath, RouterProvider } from "react-router-dom";
import { ErrorBoundary } from "./presentation/components/ErrorBoundary";
import { GlobalStyles } from "./presentation/components/GlobalStyles";
import { OptionsSelector } from "./presentation/components/SettingsSelector";
import { gameScreenPaths, router } from "./presentation/routing/Routing";
import { CustomThemeProvider } from "./providers/CustomThemeProvider";
import { SocketIOProvider } from "./providers/SocketIOProvider";
import { store } from "./state-management/store";

const GameAwareOptions = () => {
  const pathname = useSyncExternalStore(
    router.subscribe,
    () => router.state.location.pathname,
  );
  const onGameScreen = gameScreenPaths.some((path) =>
    matchPath(path, pathname),
  );
  return <OptionsSelector showGameControls={onGameScreen} />;
};

function App() {
  return (
    <ErrorBoundary>
      <Provider store={store}>
        <SocketIOProvider>
          <CustomThemeProvider>
            <RouterProvider router={router} />
            <GlobalStyles />
            <GameAwareOptions />
          </CustomThemeProvider>
        </SocketIOProvider>
      </Provider>
    </ErrorBoundary>
  );
}

export default App;
