import { useRef } from "react";
import { useStream } from "./useStream.js";

// A <video> showing a MediaStream. Muted: the voices play through <audio>
// elements.
const StreamVideo = ({ stream, className, videoRef }) => {
  const ownRef = useRef(null);
  const ref = videoRef ?? ownRef;
  useStream(ref, stream);
  return <video ref={ref} autoPlay playsInline muted className={className} />;
};

export default StreamVideo;
