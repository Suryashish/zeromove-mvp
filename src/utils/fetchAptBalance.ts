export async function fetchAptBalance(address: string, networkName?: string) {
	// map simple network names to RPC endpoints
	if (!networkName) {
		console.warn('[fetchAptBalance] missing networkName');
		throw new Error('Missing network name');
	}
	const name = String(networkName).toLowerCase();
	const rpc =
		name === 'mainnet' ? "https://fullnode.mainnet.aptoslabs.com" :
		name === 'testnet' ? "https://fullnode.testnet.aptoslabs.com" :
		name === 'devnet' ? "https://fullnode.devnet.aptoslabs.com" :
		null;

	if (!rpc) {
		console.warn('[fetchAptBalance] unknown network:', networkName);
		throw new Error(`Unknown network: ${networkName}`);
	}

	// asset type must be URL-encoded
	const assetType = encodeURIComponent("0x1::aptos_coin::AptosCoin");
	const url = `${rpc}/v1/accounts/${address}/balance/${assetType}`;
	const res = await fetch(url);
	if (!res.ok) throw new Error(await res.text());
	const data = await res.json(); // usually { amount: "<number-as-string>" } or numeric
	const amount = BigInt(data.amount ?? data);
	return amount; // raw integer (divide by 10**8 to display APT)
}
