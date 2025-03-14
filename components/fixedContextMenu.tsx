import { useGlobalContext } from "@/app/_layout";
import ContextMenu, { ContextMenuProps } from "react-native-context-menu-view";

export const FixedContextMeu: React.FC<ContextMenuProps> = (props) => {
  const { setShowScreenBlock } = useGlobalContext();
  return (
    <ContextMenu
      onStartShouldSetResponder={() => {
        console.log('w')
        setShowScreenBlock(true);
        return false;
      }}
      onPress={(e) => {
        console.log("k")
        setShowScreenBlock(false);
        console.log("c")
        props.onPress?.(e);
      }}
      onCancel={() => {
        setShowScreenBlock(false);
        props.onCancel?.();
      }}
      {...props}
    />
  );
};