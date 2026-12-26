import {
  RefreshCw,
  PowerOff,
  FileWarning,
  Snowflake,
  AudioLines,
  TriangleAlert,
  WifiOff,
  VolumeX,
  HardDrive,
  Usb,
  Activity,
  MonitorX,
} from "lucide-react";

// Ilustraciones de la botonera. Un solo juego de materiales para todo el catálogo.
const serie = (n) => Array.from({ length: n }, (_, i) => i);
export function Materiales() {
  return (
    <svg width="0" height="0" aria-hidden="true" className="materiales">
      <defs>
        {Object.entries({
          frente: ["#526064", "#253338", "#10191c"],
          metal: ["#afbfc0", "#637275", "#28383b"],
          vidrio: ["#45666b", "#122d33", "#07191e"],
          blanco: ["#ffffff", "#e8efec", "#bacdca"],
          aluminio: ["#dce4e4", "#9baeb0", "#61757b"],
          goma: ["#394a4a", "#17282a", "#0d191d"],
          luz: ["#8dfcdc", "#8d99ff", "#ee84f4"],
          lima: ["#eaff9b", "#caff29", "#74c53b"],
        }).map(([id, colors]) => (
          <linearGradient id={id} key={id} x2=".8" y2="1">
            {colors.map((c, i) => (
              <stop key={i} offset={i / 2} stopColor={c} />
            ))}
          </linearGradient>
        ))}
        <pattern id="rejilla" width="3" height="3" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r=".82" fill="#021113" />
        </pattern>
        <radialGradient id="sombra">
          <stop stopColor="#06282b" stopOpacity=".28" />
          <stop offset="1" stopColor="#06282b" stopOpacity="0" />
        </radialGradient>
        <g id="fan">
          <circle r="20" fill="#0b171a" />
          {serie(9).map((i) => (
            <path
              key={i}
              transform={"rotate(" + 40 * i + ")"}
              d="M-2 1Q-17-4-10-15Q0-18 0-15Q-6-10 3-2Z"
              fill="url(#metal)"
            />
          ))}
          <circle r="6" fill="url(#frente)" stroke="#768788" strokeWidth=".7" />
          <circle r="18.8" fill="none" stroke="currentColor" strokeWidth="2.8" />
        </g>
      </defs>
    </svg>
  );
}

function Torre({ gamer = false }) {
  return (
    <g transform="translate(29 4)">
      <path d="M7 92v7l12 4v-8M55 107v8l11 3v-8M84 102v7l10-3v-9" fill="#192225" />
      <path d="M5 16 43 4l57 12-38 15Z" fill="url(#metal)" />
      <path d="M12 16 43 7l44 10-26 10Z" fill="url(#rejilla)" />
      <g transform="matrix(1 .25 0 1 5 16)">
        <rect width="57" height="83" fill="url(#frente)" />
        {gamer ? (
          <>
            <rect x="4" y="4" width="49" height="73" fill="url(#vidrio)" stroke="#131d20" />
            <use href="#fan" transform="translate(25 30) scale(.7)" color="#b788fb" />
            <path d="M7 48h40v8H7zm0 14h43v13H7z" fill="#0b191d" />
            <path d="M10 51h32M41 12v27m4-27v27" stroke="#66dfe6" strokeWidth="2" />
            <path d="M4 4h27L4 44ZM52 20v11L22 76H14Z" fill="#fff" opacity=".08" />
          </>
        ) : (
          <>
            <rect x="4" y="4" width="49" height="74" fill="url(#goma)" stroke="#101c1f" />
            <rect x="10" y="11" width="27" height="21" fill="url(#rejilla)" />
            <path d="M50 10v63" stroke="#475656" strokeWidth="1.5" />
          </>
        )}
        {[
          [6, 6],
          [51, 6],
          [6, 76],
          [51, 76],
        ].map(([x, y]) => (
          <circle key={x + ":" + y} cx={x} cy={y} r="1" fill="#8f9999" />
        ))}
      </g>
      <g transform="matrix(1 -.38 0 1 62 30.25)">
        <rect width="38" height="83" fill="url(#goma)" rx="1" />
        {gamer ? (
          <>
            {[16, 41.5, 67].map((y) => (
              <g key={y} transform={"translate(19 " + y + ") scale(.6)"}>
                <use href="#fan" />
                <circle r="18.8" fill="none" stroke="url(#luz)" strokeWidth="3" />
              </g>
            ))}
          </>
        ) : (
          <>
            <path fill="url(#frente)" d="M2 1h34v80H2z" />
            <path fill="url(#rejilla)" d="M7 25h29v54H7z" />
            <path d="M6 8h25M6 12h25" stroke="#101719" strokeWidth="2.5" />
            <path d="M4 22v57" stroke="#caff29" strokeWidth="1.75" />
            <circle cx="29" cy="19" r="1.6" fill="#caff29" />
            <path d="M6 19h5m2 0h5" stroke="#101719" strokeWidth="2" />
          </>
        )}
      </g>
    </g>
  );
}
function Mini({ clara }) {
  return (
    <g transform={clara ? "translate(11 -1)" : "translate(4 18)"}>
      <g transform={clara ? "matrix(.9 0 0 1 0 2)" : "translate(0 -10)"}>
        <path fill={clara ? "url(#blanco)" : "url(#metal)"} d="m17 41 55-20 66 17-55 24Z" />
        <path
          fill={clara ? "#cedbdc" : "url(#frente)"}
          d={clara ? "M17 41l66 21v55L17 94Z" : "M17 41l66 21v31L17 70Z"}
        />
        <path
          fill={clara ? "url(#blanco)" : "url(#goma)"}
          d={clara ? "M83 62l55-24v54l-55 25Z" : "M83 62l55-24v30L83 93Z"}
        />
        <path
          fill="url(#rejilla)"
          opacity=".7"
          d={clara ? "M22 49l55 17v43L22 90Z" : "M22 49l55 17v20L22 68Z"}
        />
        <g transform="matrix(1 -.43 0 1 84 62)">
          <circle cx="43" cy="15" r="5" fill="#58696b" />
          <circle cx="43" cy="15" r="3" fill="#caff29" />
          <path d="M9 15h8m3 0h8" stroke="#071b20" strokeWidth="4" />
          {clara && <path d="M8 33h38M8 36h38M8 39h38M8 42h38" stroke="#9dacaa" />}
        </g>
      </g>
    </g>
  );
}
const simbolos = {
  reinicio: RefreshCw,
  apagado: PowerOff,
  inicio: FileWarning,
  congelada: Snowflake,
  ruido: AudioLines,
  azul: TriangleAlert,
  red: WifiOff,
  sonido: VolumeX,
  disco: HardDrive,
  usb: Usb,
  intermitente: Activity,
  monitor: MonitorX,
};
function Monitor({ tipo }) {
  const Icono = simbolos[tipo];
  return (
    <g transform="translate(16 4)">
      <path d="m40 102 34-9 29 10v5l-35 9-28-9Z" fill="url(#frente)" />
      <path d="m40 102 34-9 29 10-35 9Z" fill="url(#metal)" />
      <path d="M60 72v27l17 4V76" fill="url(#frente)" />
      <g transform="matrix(1 .14 0 1 3 9)">
        <rect x="3" y="-2" width="117" height="73" rx="3" fill="url(#metal)" />
        <rect width="117" height="73" rx="3" fill="#162529" />
        <rect x="4" y="4" width="109" height="61" fill={tipo === "azul" ? "#2361b5" : "url(#vidrio)"} />
        <path d="M4 4h74L28 65H4Z" fill="#fff" opacity=".035" />
        <path d="M96 69h7" stroke="#caff29" strokeWidth="1.5" />
        {Icono && (
          <Icono
            x={39}
            y={15}
            size={39}
            strokeWidth={1.8}
            color={
              tipo === "azul"
                ? "white"
                : ["reinicio", "red", "congelada", "disco", "usb"].includes(tipo)
                  ? "#82e8e4"
                  : "#ffbf80"
            }
          />
        )}
        {tipo === "rayas" &&
          serie(11).map((i) => (
            <rect
              key={i}
              x={7 + i * 9}
              y="4"
              width={2 + (i % 3) * 2}
              height="61"
              fill={["#67d1ff", "#ff8477", "#ab85dc", "#f3d466"][i % 4]}
            />
          ))}
        {tipo === "pantalla" && (
          <g>
            <path d="M4 61 40 30 55 46 75 21 113 54V65H4Z" fill="#598d76" />
            <path d="M24 65 69 39 113 61v4" fill="#94b8a1" />
            <circle cx="31" cy="20" r="6" fill="#caff29" />
          </g>
        )}
      </g>
    </g>
  );
}
function Teclado() {
  return (
    <g transform="matrix(1 .25 -.7 .58 43 21)">
      <rect y="8" width="115" height="72" rx="5" fill="#0a1b1e" />
      <rect width="115" height="72" rx="5" fill="url(#metal)" />
      {serie(6).map((y) =>
        serie(13).map((x) => {
          if (y === 5 && x > 2 && x < 8) return null;
          return (
            <g key={y * 13 + x} transform={"translate(" + (4 + x * 8.3) + " " + (4 + y * 11) + ")"}>
              <rect y="2" width={x === 2 && y === 5 ? 49 : 7.2} height="9.5" rx="1" fill="#07181d" />
              <rect
                width={x === 2 && y === 5 ? 49 : 7.2}
                height="9"
                rx="1"
                fill={(!x && !y) || (x === 12 && y === 3) ? "#caff29" : "url(#frente)"}
              />
              <path d="M2 3h2" stroke="#ddd" strokeWidth=".7" />
            </g>
          );
        }),
      )}
    </g>
  );
}
function Cable({ video, red }) {
  return (
    <g transform="rotate(-14 80 66)" strokeLinejoin="round">
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <ellipse
            cx="80"
            cy={74 - i * 7}
            rx="48"
            ry="29"
            fill="none"
            stroke={red ? "#184876" : "#0d2125"}
            strokeWidth="8"
          />
          <ellipse
            cx="80"
            cy={72 - i * 7}
            rx="48"
            ry="29"
            fill="none"
            stroke={red ? "#5e9fc2" : "#516469"}
            strokeWidth="2"
          />
        </g>
      ))}
      <path
        d="M34 68Q11 95 72 92M123 49Q96 31 53 70"
        stroke={red ? "#17517a" : "#1c3236"}
        fill="none"
        strokeWidth="7"
      />
      <path d="M48 32l11 16 7-3-9-16z" fill="#caff29" />
      {[0, 1].map((i) => (
        <g key={i} transform={i ? "translate(54 69) rotate(132)" : "translate(70 92) rotate(6)"}>
          {red ? (
            <g>
              <rect x="16" y="-8" width="20" height="16" fill="#bdcfd1" stroke="#72979c" />
              <path d="M26-5h10M26-2h10M26 1h10M26 4h10" stroke="#c38a39" strokeWidth="2" />
            </g>
          ) : video ? (
            <path d="M16-7h17V7H16z" fill="#bd965f" />
          ) : (
            <path d="M18-6h15m-15 6h12M18 6h15" stroke="#9ea7a4" strokeWidth="3" />
          )}
          <rect x="-3" y="-10" width="24" height="20" rx="3" fill="url(#frente)" />
          <path d="M2-7v14m3-14v14" stroke="#101e22" strokeWidth="1.6" />
        </g>
      ))}
    </g>
  );
}
function Accesorio({ tipo }) {
  if (tipo === "auriculares")
    return (
      <g transform="rotate(-13 80 66)">
        <path d="M37 83V63a43 46 0 1 1 86 0v20" fill="none" stroke="url(#frente)" strokeWidth="13" />
        <path d="M39 46Q46 18 77 14" stroke="#8eaca8" strokeWidth="3" fill="none" />
        {[-1, 1].map((dir) => (
          <g key={dir} transform={"translate(80 83) scale(" + dir + " 1) rotate(10)"}>
            <rect x="26" y="-26" width="24" height="50" rx="11" fill="#15282b" />
            <rect x="38" y="-26" width="20" height="48" rx="10" fill="url(#metal)" />
            <path d="M41-21v38" stroke="#caff29" strokeWidth="2" />
          </g>
        ))}
      </g>
    );
  if (tipo === "wifi" || tipo === "pendrive")
    return (
      <g transform={"translate(80 69) rotate(" + (tipo === "wifi" ? 38 : 54) + ")"}>
        <rect x="-14" y="-51" width="28" height="25" fill="url(#aluminio)" stroke="#70878c" />
        <path d="M-9-42h6m6 0h6" stroke="#143039" strokeWidth="5" />
        <rect x="-20" y="-28" width="40" height="78" rx="7" fill="url(#goma)" />
        <rect
          x="-23"
          y="-28"
          width="37"
          height="76"
          rx="7"
          fill={tipo === "wifi" ? "url(#metal)" : "url(#frente)"}
        />
        <path d="M-23-19h37" stroke="#caff29" strokeWidth="3" />
        {tipo === "wifi" ? (
          <path
            d="M-18 5q14-12 28 0M-13 11q9-8 18 0M-7 17q3-3 6 0"
            fill="none"
            stroke="white"
            strokeWidth="3"
          />
        ) : (
          <Usb x="-16" y="-6" color="#bed1ce" />
        )}
        <circle cx="-4" cy="35" r="4" fill="#0b191b" />
      </g>
    );
  if (tipo === "ninguno")
    return (
      <g transform="translate(80 61) rotate(-16)">
        <circle cy="7" r="44" fill="url(#goma)" />
        <circle r="44" fill="url(#metal)" />
        <circle r="37" fill="url(#vidrio)" />
        <path d="M-18 0h36" stroke="#caff29" strokeWidth="8" strokeLinecap="round" />
      </g>
    );
  const fuente = tipo === "fuente";
  return (
    <g transform="translate(80 64) rotate(31)">
      {fuente && (
        <path
          d="M-12 30Q-8 76-54 62T-41-15M-10-21v-37M11-21v-37"
          fill="none"
          stroke="#1c3236"
          strokeWidth="6"
        />
      )}
      <rect x="-29" y="-36" width="68" height={fuente ? 69 : 89} rx="8" fill="url(#goma)" />
      <rect x="-37" y="-43" width="68" height={fuente ? 69 : 89} rx="8" fill="url(#frente)" />
      <path d="M-27-33h12" stroke="#caff29" strokeWidth="3" />
      {fuente ? (
        <rect x="-28" y="-24" width="50" height="40" fill="url(#rejilla)" />
      ) : (
        <g>
          <path d="M-37 20h68v23h-68z" fill="url(#metal)" />
          <HardDrive x="-16" y="-18" color="#b9d4d0" />
        </g>
      )}
    </g>
  );
}
export default function Hardware({ tipo }) {
  return (
    <svg viewBox="0 0 160 130" className="hardware" aria-hidden="true">
      <ellipse cx="80" cy={tipo === "teclado" ? 99 : 106} rx="69" ry="17" fill="url(#sombra)" />
      {tipo === "pc" && <Torre />}
      {tipo === "gamer" && <Torre gamer />}
      {tipo === "mini" && <Mini />}
      {tipo === "compacta" && <Mini clara />}
      {(simbolos[tipo] || tipo === "rayas" || tipo === "pantalla") && <Monitor tipo={tipo} />}
      {tipo === "oficina" && (
        <>
          <g transform="translate(-5 26) scale(.68)">
            <Monitor tipo="pantalla" />
          </g>
          <g transform="translate(72 16) scale(.76)">
            <Torre />
          </g>
        </>
      )}
      {tipo === "workstation" && (
        <>
          <g transform="translate(-8 23) scale(.65)">
            <Monitor tipo="pantalla" />
          </g>
          <g transform="translate(64 23) scale(.65)">
            <Monitor tipo="pantalla" />
          </g>
          <g transform="translate(32 69) scale(.52)">
            <Teclado />
          </g>
        </>
      )}
      {tipo === "torre" && (
        <g transform="translate(-10 -3) scale(1.12 1.06)">
          <Torre />
        </g>
      )}
      {tipo === "partes" && (
        <>
          <g transform="translate(10 15) scale(.62)">
            <Mini clara />
          </g>
          <use href="#fan" transform="translate(102 82) scale(1.42)" color="#a0d863" />
          <g transform="translate(4 44) scale(.66)">
            <Accesorio tipo="externo" />
          </g>
        </>
      )}
      {["fuente", "pendrive", "externo", "wifi", "auriculares", "ninguno"].includes(tipo) && (
        <Accesorio tipo={tipo} />
      )}
      {tipo === "fan" && (
        <g transform="matrix(.95 .18 -.1 1 42 8)">
          <rect width="92" height="92" fill="url(#metal)" rx="9" />
          <rect x="-7" y="4" width="92" height="92" fill="url(#frente)" rx="9" />
          {[
            [1, 12],
            [77, 12],
            [1, 88],
            [77, 88],
          ].map(([x, y]) => (
            <circle key={x + ":" + y} cx={x} cy={y} r="3" stroke="#898e8c" fill="#192324" />
          ))}
          <use href="#fan" transform="translate(39 50) scale(2.1)" color="#ff9659" />
        </g>
      )}
      {tipo === "power" && (
        <g transform="translate(80 58) rotate(-27) scale(1 .87)">
          <circle cy="10" r="48" fill="url(#goma)" />
          <circle r="48" fill="url(#aluminio)" />
          <circle r="44" fill="#17292f" />
          <circle r="39" fill="url(#frente)" />
          <path
            d="M-13-18a22 22 0 1 0 26 0M0-26V-3"
            fill="none"
            stroke="#caff29"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </g>
      )}
      {tipo === "lento" && (
        <g transform="translate(80 65) rotate(-10)">
          <circle r="51" fill="url(#metal)" />
          <circle r="47" fill="url(#vidrio)" />
          {serie(23).map((i) => (
            <path
              key={i}
              transform={"rotate(" + (-121 + i * 11) + ")"}
              d="M0-42v8"
              stroke={i < 6 ? "#ff9e60" : "#91b8b4"}
              strokeWidth="3"
            />
          ))}
          <path d="M-37 -5 0-5V5Z" fill="#ff9e60" />
          <circle r="7" fill="url(#aluminio)" />
          <path d="M-10 24h20" stroke="#96aca8" strokeWidth="4" />
        </g>
      )}
      {tipo === "teclado" && <Teclado />}
      {tipo === "mouse" && (
        <g transform="translate(81 62) rotate(32)">
          <rect x="-29" y="-44" width="62" height="98" rx="30" fill="#15282b" />
          <rect x="-32" y="-48" width="60" height="98" rx="30" fill="url(#frente)" />
          <path d="M-2-48v40m-30 4 30-6 30 6" fill="none" stroke="#0e1b20" strokeWidth="2" />
          <rect
            x="-6"
            y="-34"
            width="8"
            height="18"
            rx="4"
            fill="#caff29"
            stroke="#122627"
            strokeWidth="2"
          />
          <path d="M-9 24h12v11H-9z" fill="none" stroke="#caff29" />
        </g>
      )}
      {["cable", "hdmi", "ethernet"].includes(tipo) && (
        <Cable video={tipo === "hdmi"} red={tipo === "ethernet"} />
      )}
    </svg>
  );
}
