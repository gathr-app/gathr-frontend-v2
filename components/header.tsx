import { View, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import React from "react";

import { HeaderOptionProps } from "@/utils/interfaces";
import { FixedSafeAreaView } from "./fixedSafeAreaView";

export const BasicHeader: React.FC<HeaderOptionProps> = ({ headerName }) => {
    return (
        <FixedSafeAreaView className="bg-appBackground2" disableBottomSafeArea>
            <View className="flex-row items-center justify-center h-10 px-4 w-screen">
                <Text className="text-appPrimary font-semibold">{headerName}</Text>
            </View>
        </FixedSafeAreaView>
    );
};