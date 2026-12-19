import { Provider } from 'react-redux';
import { store } from './src/store/store';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { colors } from './src/design/theme';
import { LogVisitScreen } from './src/screens/LogVisitScreen';
import { TodayScreen } from './src/screens/TodayScreen';

export default function App() {
  const [logging, setLogging] = useState(false);

  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
          {logging
            ? <LogVisitScreen onBack={() => setLogging(false)} />
            : <TodayScreen onLog={() => setLogging(true)} />}
        </SafeAreaView>
      </SafeAreaProvider>
    </Provider>
  );
}
