import {
  DoorClosed,
  Zap,
  Footprints,
  Swords,
  GitBranch,
  Handshake,
  Search,
  Eye,
  Heart,
  Scale,
  TrainFront,
  Clock3,
  MessageCircleWarning,
  KeyRound,
  CloudRain,
  Flag,
} from "lucide-react";

export const sceneTypes = [
  [
    "Indoor discussion",
    DoorClosed,
    "closed the door and pulled a chair away from the table.",
    "Can anyone hear us through that wall?",
    "Only if we start shouting.",
    "Let them listen.",
  ],
  [
    "Action",
    Zap,
    "ducked as the first window blew in. Glass skittered across the floor.",
    "Where’s the way out?",
    "Through the gap. Move!",
    "Go. I’ll cover you.",
  ],
  [
    "Chase",
    Footprints,
    "cut through the market, scattering crates. The footsteps behind grew louder.",
    "How close are they?",
    "Close enough to hear you.",
    "Split up at the bridge!",
  ],
  [
    "Fight",
    Swords,
    "caught the first blow on a forearm. The second knocked the air out of the room.",
    "Are we done?",
    "You haven’t even touched me.",
    "Give it a second.",
  ],
  [
    "Decision",
    GitBranch,
    "drew two lines in the dust and put a finger on the point where they split.",
    "Who gets to choose?",
    "The one who has to live with it.",
    "Then give me a moment.",
  ],
  [
    "Meeting",
    Handshake,
    "held out a hand. Several seconds passed before anyone took it.",
    "Were you expecting somebody else?",
    "Somebody older.",
    "We get that a lot.",
  ],
  [
    "Investigation",
    Search,
    "tilted the page toward the light. The pressure marks spelled out a second address.",
    "Who had the original?",
    "The same person who told us to stop looking.",
    "Get a pencil.",
  ],
  [
    "Reveal",
    Eye,
    "unfolded the photograph. There was one more face in the frame.",
    "You knew all this time?",
    "I only found out last night.",
    "Look at the date.",
  ],
  [
    "Romance",
    Heart,
    "reached for the last cup and stopped at the brush of a hand.",
    "Do you need to leave right now?",
    "I missed the last train on purpose.",
    "Then stay.",
  ],
  [
    "Negotiation",
    Scale,
    "pushed the unsigned contract back across the table.",
    "What would make you sign?",
    "Take the last clause out.",
    "You can have half of it.",
  ],
  [
    "Journey",
    TrainFront,
    "watched the last familiar landmark disappear behind a bend.",
    "How much farther?",
    "We left the map an hour ago.",
    "Keep going.",
  ],
  [
    "Suspense",
    Clock3,
    "held a breath as the doorknob turned a fraction and stopped.",
    "Did you lock it?",
    "I thought you did.",
    "Don’t move.",
  ],
  [
    "Confrontation",
    MessageCircleWarning,
    "stepped into the doorway, blocking the only exit.",
    "Say it to my face this time.",
    "You already know what I said.",
    "I want to hear why.",
  ],
  [
    "Escape",
    KeyRound,
    "turned the key twice and caught the latch before it clicked.",
    "How long until they notice?",
    "Until the next head count.",
    "Leave the key.",
  ],
  [
    "Aftermath",
    CloudRain,
    "lifted a broken chair upright and sat among the ruins.",
    "What do we tell them?",
    "Start with who made it out.",
    "I’ll make the call.",
  ],
  [
    "Resolution",
    Flag,
    "took the last box outside and stood in the empty doorway.",
    "What happens tomorrow?",
    "For once we get to find out.",
    "I can live with that.",
  ],
] as const;

export function SceneType({
  value,
  set,
}: {
  value?: string;
  set: (value: string) => void;
}) {
  return (
    <label>
      Scene type
      <select
        aria-label="Scene type"
        value={value || ""}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">Unspecified</option>
        {value && !sceneTypes.some(([kind]) => kind === value) && (
          <option value={value}>{value}</option>
        )}
        {sceneTypes.map(([type]) => (
          <option key={type}>{type}</option>
        ))}
      </select>
    </label>
  );
}
