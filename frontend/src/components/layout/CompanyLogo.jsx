import { useQuery } from "@tanstack/react-query";
import Logo from "@/components/layout/Logo";
import { COMPANY_KEY, getCompany } from "@/modules/company/api";

/** Logo con la imagen y el nombre de la configuración. Mientras carga, usa los de la app. */
export default function CompanyLogo(props) {
    const { data } = useQuery({ queryKey: COMPANY_KEY, queryFn: getCompany, staleTime: 5 * 60 * 1000 });

    // key: una imagen nueva se vuelve a intentar aunque la anterior haya fallado.
    return <Logo key={data?.logo_url} src={data?.logo_url} name={data?.name} {...props} />;
}
