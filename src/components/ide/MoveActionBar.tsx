import { useEffect, useState } from "react";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { WalletSelector } from "@aptos-labs/wallet-adapter-ant-design";
import { Rocket, Play } from "lucide-react";
import { useAppNetwork } from "../../contexts/AppProviders";
import { Network } from "@aptos-labs/ts-sdk";
import UserCard from "../navbar/UserCard";
import WalletModal from "../navbar/WalletModal";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
} from "../ui/dropdown-menu";

export type MoveActionBarProps = {
  onCompile: () => void;
  disabled?: boolean;
  deployDisabled?: boolean;
};

export default function MoveActionBar({
  onCompile,
  disabled = false,
  deployDisabled = false,
}: MoveActionBarProps) {
  const { account, connected, wallet, network: walletNetwork } = useWallet();
  const { network, setNetwork } = useAppNetwork();
  const [openModal, setOpenModal] = useState(false);
  const [aptosBalance, setAptosBalance] = useState<string | null>(null);

  useEffect(() => {
    if (!connected || !account?.address) {
      setAptosBalance(null);
      return;
    }

    const addr = account.address?.toString();
    let cancelled = false;

    async function fetchBalance(address: string) {
      try {
        const activeNetwork = (walletNetwork?.name as unknown as Network) ?? network;
        const base =
          activeNetwork === Network.MAINNET ? "https://fullnode.mainnet.aptoslabs.com" :
          activeNetwork === Network.TESTNET ? "https://fullnode.testnet.aptoslabs.com" :
          "https://fullnode.devnet.aptoslabs.com";

        const res = await fetch(`${base}/v1/accounts/${address}/resources`);
        if (!res.ok) throw new Error("failed to fetch");
        const resources = await res.json();
        const coin = resources.find((r: any) => r.type && r.type.indexOf('0x1::coin::CoinStore<0x1::aptos_coin::AptosCoin>') !== -1);
        const value = coin?.data?.coin?.value;
        if (!cancelled) {
          if (value != null) {
            const human = (Number(value) / 1e8).toLocaleString(undefined, { maximumFractionDigits: 8 });
            setAptosBalance(human);
          } else {
            setAptosBalance("0");
          }
        }
      } catch (e) {
        if (!cancelled) setAptosBalance(null);
      }
    }

    fetchBalance(addr!);
    return () => { cancelled = true; };
  }, [connected, account, network, walletNetwork]);

  return (
    <div className="ide-actions">
      <button
        className="flex items-center justify-center gap-2 px-3 py-2 text-xs bg-gray-700 text-white rounded hover:bg-gray-800 active:bg-gray-900 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors duration-200 cursor-pointer"
        onClick={onCompile}
        title="Compile code"
        disabled={disabled}
      >
        <Play size={16} />
        <span>Compile</span>
      </button>


      {!connected && (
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
      )}

      {connected && account && wallet ? (
        <button onClick={() => setOpenModal(true)} title="Wallet / Account">
          <UserCard
            walletName={wallet?.name}
            address={account?.address?.toString()}
            onClick={() => setOpenModal(true)}
          />
        </button>
      ) : (
        // show WalletSelector when not connected
        <div className="wallet-selector-wrapper">
          <WalletSelector />
        </div>
      )}

      {openModal && (
        <WalletModal
          onClose={() => setOpenModal(false)}
          walletName={wallet?.name}
          address={account?.address?.toString()}
          balance={aptosBalance}
        />
      )}
    </div>
  );
}
