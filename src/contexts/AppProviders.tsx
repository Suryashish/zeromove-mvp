import React, { createContext, useContext, useState, useMemo } from "react";
import { AptosWalletAdapterProvider } from "@aptos-labs/wallet-adapter-react";
import { Network } from "@aptos-labs/ts-sdk";
import { toast } from "sonner";

type AppNetworkContextValue = {
	network: Network;
	setNetwork: (n: Network) => void;
};

const AppNetworkContext = createContext<AppNetworkContextValue | undefined>(undefined);

export function useAppNetwork() {
	const ctx = useContext(AppNetworkContext);
	if (!ctx) throw new Error("useAppNetwork must be used within AppProviders");
	return ctx;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
	// pick initial network from localStorage if available
	const stored = typeof window !== "undefined" ? (localStorage.getItem("appNetwork") as Network | null) : null;
	const initial = stored && (Object.values(Network) as string[]).includes(stored) ? stored : Network.MAINNET;

	const [network, setNetworkState] = useState<Network>(initial);
	// providerKey forces AptosWalletAdapterProvider to remount when network changes
	const [providerKey, setProviderKey] = useState<string>(`aptos-${initial}`);

	// wrapped setter persists selection and remounts provider
	const setNetwork = (n: Network) => {
		setNetworkState(n);
		try {
			localStorage.setItem("appNetwork", n);
		} catch (e) {
			// ignore localStorage errors
		}
		setProviderKey(`aptos-${n}`);
	};

	const ctxValue = useMemo(() => ({ network, setNetwork }), [network]);

	return (
		<AppNetworkContext.Provider value={ctxValue}>
			{/* key causes remount on network change so the wallet adapter picks up new dappConfig */}
			<AptosWalletAdapterProvider
				key={providerKey}
				autoConnect={true}
				dappConfig={{ network }}
				onError={(error) => {
					toast.error(error || "Unknown wallet error");
				}}
			>
				{children}
			</AptosWalletAdapterProvider>
		</AppNetworkContext.Provider>
	);
}