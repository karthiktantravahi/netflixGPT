import { useSyncUserData } from "../hooks/useSyncUserData";

const UserDataSynchronizer = () => {
  useSyncUserData();
  return null;
};

export default UserDataSynchronizer;
