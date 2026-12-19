import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { BrandMark } from './src/design/components';
import { colors, space, type } from './src/design/theme';

export default function App() {
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <BrandMark size={80} />
      <Text accessibilityRole="header" style={type.title}>Field Visits</Text>
      <Text style={type.body}>A daily log for shop visits</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    gap: space.md, backgroundColor: colors.canvas,
  },
});
