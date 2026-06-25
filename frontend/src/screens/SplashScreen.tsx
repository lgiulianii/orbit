import { Text, View } from "react-native";

export function SplashScreen() {
  return (
    <View style={{ flex: 1, backgroundColor: "#182045", alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: "#FFFFFF", fontSize: 18, fontWeight: "700" }}>Orbit</Text>
      <Text style={{ color: "#D4C8B8", marginTop: 8 }}>opening...</Text>
    </View>
  );
}
