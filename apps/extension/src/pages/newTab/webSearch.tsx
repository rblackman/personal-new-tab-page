import { useAtomValue } from "jotai";
import SearchBox from "../../components/search/searchBox";
import { showSearchAtom } from "../../state/atoms";

/** The search box, unless it's switched off in Options. */
export default function WebSearch() {
	const show = useAtomValue(showSearchAtom);
	return show ? <SearchBox /> : null;
}
