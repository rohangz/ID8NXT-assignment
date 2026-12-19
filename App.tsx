import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={styles.tile}>
        <View style={styles.pin}>
          <View style={styles.dot} />
        </View>
      </View>
      <Text accessibilityRole="header" style={styles.title}>Field Visits</Text>
      <Text style={styles.subtitle}>A daily log for shop visits</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7F8F2',
  },
  tile: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#104D42',
    marginBottom: 20,
  },
  pin: {
    width: 34,
    height: 34,
    marginBottom: 6,
    borderRadius: 17,
    borderBottomRightRadius: 3,
    transform: [{ rotate: '45deg' }],
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D6F784',
  },
  dot: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#104D42' },
  title: { fontSize: 36, fontWeight: '800', letterSpacing: -1, color: '#103D36' },
  subtitle: { fontSize: 17, color: '#50665E', marginTop: 6 },
});
