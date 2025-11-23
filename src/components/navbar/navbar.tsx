import { useEffect, useState } from 'react'
import { WalletSelector } from "@aptos-labs/wallet-adapter-ant-design";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
import './navbar.css'
import UserCard from './UserCard';
import { useAppNetwork } from '../../contexts/AppProviders';
import { Network } from "@aptos-labs/ts-sdk";
import { Button } from '../ui/button';
import {
	DropdownMenu,
	DropdownMenuTrigger,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
} from '../ui/dropdown-menu';

export default function Navbar() {
    const { account, connected, wallet, network: walletNetwork } = useWallet();
    const { network, setNetwork } = useAppNetwork(); // use global network
    const [, setAptosBalance] = useState<string | null>(null);

    useEffect(() => {
        if (!connected || !account?.address) {
            setAptosBalance(null);
            return;
        }

        const addr = account.address?.toString();
        let cancelled = false;

        async function fetchBalance(address: string) {
            try {
                // prefer the wallet-reported network; fall back to app-selected network
                const activeNetwork = (walletNetwork?.name as unknown as Network) ?? network;
                const base =
                    activeNetwork === Network.MAINNET ? "https://fullnode.mainnet.aptoslabs.com" :
                    activeNetwork === Network.TESTNET ? "https://fullnode.testnet.aptoslabs.com" :
                    "https://fullnode.devnet.aptoslabs.com";

                const res = await fetch(`${base}/v1/accounts/${address}/resources`);
                if (!res.ok) throw new Error('failed to fetch');
                const resources = await res.json();
                // find aptos coin store resource
                const coin = resources.find((r: any) => r.type && r.type.indexOf('0x1::coin::CoinStore<0x1::aptos_coin::AptosCoin>') !== -1);
                const value = coin?.data?.coin?.value;
                if (!cancelled) {
                    if (value != null) {
                        // Aptos uses 8 decimals
                        const human = (Number(value) / 1e8).toLocaleString(undefined, { maximumFractionDigits: 8 });
                        setAptosBalance(human);
                    } else {
                        setAptosBalance('0');
                    }
                }
            } catch (e) {
                if (!cancelled) setAptosBalance(null);
            }
        }

        fetchBalance(addr!);
        return () => { cancelled = true; };
    }, [connected, account, network, walletNetwork]); // re-run when wallet-reported network changes

    return (
        <nav
            className="w-full h-14 flex items-center justify-between sticky top-0 left-0 z-50 shadow-md bg-[#18181b]/95 backdrop-blur"
            style={{ height: 'var(--navbar-height)' }}
        >
            <div className="flex items-center h-full px-4">
                {/* Logo moved to sidebar */}
            </div>
            {/* Always render a flex container with fixed height for wallet/network controls */}
            <div className="flex items-center gap-4 h-full flex-1 justify-end min-h-14">
                <div className="flex items-center gap-4 h-full">
                    {!connected && (
                        <>
                            {/* Network dropdown to the left */}
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="px-3 py-2 text-xs border border-white/10 bg-linear-to-r from-gray-900 via-gray-800 to-gray-900 text-gray-100 rounded-lg shadow hover:bg-gray-700 transition"
                                    >
                                        {network === Network.MAINNET ? 'Mainnet' : network === Network.TESTNET ? 'Testnet' : 'Devnet'}
                                        <span className="ml-2">&#9662;</span>
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                    align="end"
                                    className="bg-gray-900 text-white rounded-xl shadow-2xl py-2 min-w-[140px] border border-gray-700"
                                >
                                    <DropdownMenuLabel className="text-xs text-gray-400 px-4 pb-2">Select Network</DropdownMenuLabel>
                                    <DropdownMenuItem
                                        className="text-sm px-4 py-2 hover:bg-gray-800 rounded-lg cursor-pointer transition"
                                        onClick={() => setNetwork(Network.TESTNET)}
                                    >
                                        Testnet
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        className="text-sm px-4 py-2 hover:bg-gray-800 rounded-lg cursor-pointer transition"
                                        onClick={() => setNetwork(Network.MAINNET)}
                                    >
                                        Mainnet
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        className="text-sm px-4 py-2 hover:bg-gray-800 rounded-lg cursor-pointer transition"
                                        onClick={() => setNetwork(Network.DEVNET)}
                                    >
                                        Devnet
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                            {/* Connect wallet button to the right */}
                            <WalletSelector />
                        </>
                    )}
                    {connected && account && wallet ? (
                        <UserCard
                            walletName={wallet?.name}
                            address={account?.address?.toString()}
                        />
                    ) : null}
                </div>
            </div>
        </nav>
    )
}
