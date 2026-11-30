import { useOutletContext } from "react-router-dom";

export function useAdminUser() {
  return useOutletContext()?.user;
}