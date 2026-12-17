import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Button, TextField } from "@/components/ui";
import { Txt } from "@/components/text";

type Props = {
  loading: boolean;
  error: string | null;
  verify: (code: string, backup: boolean) => void;
};
export function SecondFactor({ loading, error, verify }: Props) {
  const { t } = useTranslation(["mobile"]);
  const [backup, setBackup] = useState(false);
  const [code, setCode] = useState("");
  return (
    <View style={{ gap: 14 }}>
      <TextField
        label={backup ? t("mobile:factor.recovery") : t("mobile:factor.code")}
        value={code}
        onChangeText={setCode}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType={backup ? "default" : "number-pad"}
        maxLength={backup ? 80 : 6}
        autoComplete="one-time-code"
      />
      {error ? <Txt>{error}</Txt> : null}
      <Button
        label={t("mobile:factor.verify")}
        loading={loading}
        disabled={backup ? !code.trim() : !/^\d{6}$/.test(code)}
        onPress={() => verify(code.trim(), backup)}
      />
      <Button
        label={
          backup ? t("mobile:factor.useCode") : t("mobile:factor.useRecovery")
        }
        disabled={loading}
        onPress={() => {
          setCode("");
          setBackup(!backup);
        }}
      />
    </View>
  );
}
