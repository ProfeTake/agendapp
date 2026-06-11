import { redirect } from "next/navigation";

// La raíz redirige al tenant demo; cada negocio vive en /<slug>.
export default function Home() {
  redirect("/don-tito");
}
