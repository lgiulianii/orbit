import { Pressable, Text } from "react-native";

type Props = {
  label: string;
  active: boolean;
  onPress: () => void;
};

export function Chip({ label, active, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: active ? "#182045" : "#D4C8B8",
        backgroundColor: active ? "#182045" : "#FFFFFF",
      }}
    >
      <Text style={{ color: active ? "#FFFFFF" : "#182045", fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}
