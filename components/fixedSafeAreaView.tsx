import { FixedSafeAreaViewProps } from "@/utils/interfaces";
import { StyleProp, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";


export const FixedSafeAreaView: React.FC<FixedSafeAreaViewProps> = (props: FixedSafeAreaViewProps) => {

    const { disableBottomSafeArea = false, disableTopSafeArea = false, disableSidesSafeArea = false, children, classes = "" } = props;

    const insets = useSafeAreaInsets();
    
    const style: StyleProp<ViewStyle> = {};

    if (!disableBottomSafeArea) {
        style.paddingBottom = insets.bottom;
    }

    if (!disableTopSafeArea) {
        style.paddingTop = insets.top;
    }

    if (!disableSidesSafeArea) {
        style.paddingRight = insets.right;
        style.paddingLeft = insets.left;
    }

    return <View className={classes} style={style}>
        {children}
    </View>;
};