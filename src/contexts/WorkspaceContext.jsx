// import { useQuery, useQueryClient } from "@tanstack/react-query";
// import { useCallback, useEffect, useMemo, useState } from "react";
// import { api } from "../lib/api";
// import { useAuth } from "./useAuth";
// import { WorkspaceContext } from "./useWorkspace";

// const STORAGE_KEY = "hostelflow-selected-workspace";

// async function fetchWorkspaces() {
//   const response = await api.get("/workspaces");
//   return response.data.workspaces || [];
// }

// export function WorkspaceProvider({ children }) {
//   const { isAuthenticated } = useAuth();
//   const queryClient = useQueryClient();

//   const [selectedWorkspaceId, setSelectedWorkspaceId] = useState(
//     () => localStorage.getItem(STORAGE_KEY) || "",
//   );

//   const {
//     data: workspaces = [],
//     isLoading,
//     isError,
//     error,
//     refetch,
//   } = useQuery({
//     queryKey: ["workspaces"],
//     queryFn: fetchWorkspaces,
//     enabled: isAuthenticated,
//     staleTime: 30_000,
//   });

//   useEffect(() => {
//     if (!isAuthenticated) {
//       setSelectedWorkspaceId("");
//       localStorage.removeItem(STORAGE_KEY);
//       queryClient.removeQueries({ queryKey: ["workspaces"] });
//     }
//   }, [isAuthenticated, queryClient]);

//   useEffect(() => {
//     if (!workspaces.length) {
//       setSelectedWorkspaceId("");
//       localStorage.removeItem(STORAGE_KEY);
//       return;
//     }

//     const selectionExists = workspaces.some(
//       (item) => item.workspace.id === selectedWorkspaceId,
//     );

//     if (!selectionExists) {
//       const firstId = workspaces[0].workspace.id;
//       setSelectedWorkspaceId(firstId);
//       localStorage.setItem(STORAGE_KEY, firstId);
//     }
//   }, [workspaces, selectedWorkspaceId]);

//   const selectWorkspace = useCallback((workspaceId) => {
//     setSelectedWorkspaceId(workspaceId);
//     localStorage.setItem(STORAGE_KEY, workspaceId);
//   }, []);

//   const createWorkspace = useCallback(
//     async (values) => {
//       const response = await api.post("/workspaces", values);
//       const created = response.data.workspace;

//       await queryClient.invalidateQueries({ queryKey: ["workspaces"] });
//       selectWorkspace(created.id);

//       return created;
//     },
//     [queryClient, selectWorkspace],
//   );

//   const selectedWorkspace = useMemo(
//     () =>
//       workspaces.find((item) => item.workspace.id === selectedWorkspaceId) ||
//       null,
//     [workspaces, selectedWorkspaceId],
//   );

//   const value = useMemo(
//     () => ({
//       workspaces,
//       selectedWorkspace,
//       selectedWorkspaceId,
//       selectWorkspace,
//       createWorkspace,
//       isLoading,
//       isError,
//       error,
//       refetch,
//     }),
//     [
//       workspaces,
//       selectedWorkspace,
//       selectedWorkspaceId,
//       selectWorkspace,
//       createWorkspace,
//       isLoading,
//       isError,
//       error,
//       refetch,
//     ],
//   );

//   return (
//     <WorkspaceContext.Provider value={value}>
//       {children}
//     </WorkspaceContext.Provider>
//   );
// }

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "./useAuth";
import { WorkspaceContext } from "./useWorkspace";

const STORAGE_KEY = "hostelflow-selected-workspace";

async function fetchWorkspaces() {
  const response = await api.get("/workspaces");
  return response.data.workspaces || [];
}

export function WorkspaceProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const [storedWorkspaceId, setStoredWorkspaceId] = useState(
    () => localStorage.getItem(STORAGE_KEY) || "",
  );

  const {
    data: workspaces = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["workspaces"],
    queryFn: fetchWorkspaces,
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

  // Clear storage and cached workspaces after logout.
  useEffect(() => {
    if (!isAuthenticated) {
      localStorage.removeItem(STORAGE_KEY);
      queryClient.removeQueries({ queryKey: ["workspaces"] });
    }
  }, [isAuthenticated, queryClient]);

  // Derive selected workspace.
  const selectedWorkspace = useMemo(() => {
    if (!isAuthenticated || workspaces.length === 0) {
      return null;
    }

    return (
      workspaces.find((item) => item.workspace.id === storedWorkspaceId) ||
      workspaces[0]
    );
  }, [isAuthenticated, workspaces, storedWorkspaceId]);

  const selectedWorkspaceId = selectedWorkspace?.workspace.id || "";

  // Update localStorage only.
  useEffect(() => {
    if (!isAuthenticated || isLoading) return;

    if (selectedWorkspaceId) {
      localStorage.setItem(STORAGE_KEY, selectedWorkspaceId);
    } else if (workspaces.length === 0) {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [isAuthenticated, isLoading, selectedWorkspaceId, workspaces.length]);

  const selectWorkspace = useCallback((workspaceId) => {
    setStoredWorkspaceId(workspaceId);
    localStorage.setItem(STORAGE_KEY, workspaceId);
  }, []);

  const createWorkspace = useCallback(
    async (values) => {
      const response = await api.post("/workspaces", values);
      const created = response.data.workspace;

      selectWorkspace(created.id);

      await queryClient.invalidateQueries({
        queryKey: ["workspaces"],
      });

      return created;
    },
    [queryClient, selectWorkspace],
  );

  const value = useMemo(
    () => ({
      workspaces,
      selectedWorkspace,
      selectedWorkspaceId,
      selectWorkspace,
      createWorkspace,
      isLoading,
      isError,
      error,
      refetch,
    }),
    [
      workspaces,
      selectedWorkspace,
      selectedWorkspaceId,
      selectWorkspace,
      createWorkspace,
      isLoading,
      isError,
      error,
      refetch,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}
